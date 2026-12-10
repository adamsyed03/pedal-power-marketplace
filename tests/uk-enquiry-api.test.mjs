import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';

test('UK enquiry client reaches validation, CRM and error responses without real writes', async () => {
  const originalFetch = globalThis.fetch;
  const oldUrl = process.env.SUPABASE_URL, oldKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  let server, baseUrl, writes = [], available = true;
  process.env.SUPABASE_URL = 'https://uk-test.invalid'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-server-key';
  globalThis.fetch = async (url, init) => {
    if (String(url).startsWith('/')) return originalFetch(baseUrl + url, init);
    assert.equal(url,'https://uk-test.invalid/rest/v1/leads');
    assert.equal(init.headers.Authorization,'Bearer test-server-key');
    writes.push(JSON.parse(init.body));
    return available ? Response.json([{id:'synthetic'}],{status:201}) : Response.json({error:'down'},{status:503});
  };
  try {
    server = await createServer({root:fileURLToPath(new URL('..',import.meta.url)),logLevel:'silent',server:{host:'127.0.0.1',port:0,hmr:false,watch:null},optimizeDeps:{noDiscovery:true,include:[]}});
    await server.listen(); baseUrl = 'http://127.0.0.1:' + server.httpServer.address().port;
    const client = await server.ssrLoadModule('/src/uk/ukLeads.ts');
    const enquiry = {name:'Test UK Customer',phone:'07123456789',email:'synthetic@example.test',source:'product-core',model:'core',page:'/uk/products/core/',marketingConsent:false};
    await client.submitUkLead(enquiry);
    assert.equal(writes.length,1); assert.equal(writes[0].phone,'+447123456789'); assert.match(writes[0].comment,/General marketing consent: no/);
    // Validation and honeypot responses never send emails or create records.
    const post = body => originalFetch(baseUrl + '/api/contact',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    assert.equal((await post({market:'uk',kind:'lead',phone:'invalid'})).status,400);
    assert.equal((await post({market:'uk',website:'robot'})).status,200);
    assert.equal(writes.length,1);
    available = false;
    await assert.rejects(client.submitUkLead(enquiry),/UK_ENQUIRY_UNAVAILABLE/);
    assert.equal(writes.length,2);
    const {default:handler} = await server.ssrLoadModule('/api/contact.ts');
    const invoke = async (body,headers) => {const res={statusCode:200,setHeader(){},status(code){this.statusCode=code;return this},json(value){this.body=value;return this}};await handler({method:'POST',body,headers},res);return res};
    const wrongOrigin = await invoke({...enquiry,market:'uk',kind:'lead'},{origin:'https://evil.invalid','x-forwarded-for':'192.0.2.1'});
    assert.equal(wrongOrigin.statusCode,403); assert.equal(writes.length,2);
    let limited;
    for(let i=0;i<6;i++) limited=await invoke({market:'uk',kind:'lead',phone:'invalid'},{'x-forwarded-for':'192.0.2.2'});
    assert.equal(limited.statusCode,429);
  } finally {
    await server?.close(); globalThis.fetch=originalFetch;
    if(oldUrl===undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL=oldUrl;
    if(oldKey===undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY=oldKey;
  }
});
