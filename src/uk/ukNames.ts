// Serbia renamed its models (Core -> Core+, Cargo -> Cargo+). The UK range keeps the original names.
export const ukBikeText = (text: string) => text.replaceAll('Core+', 'Core').replaceAll('Cargo+', 'Cargo');
