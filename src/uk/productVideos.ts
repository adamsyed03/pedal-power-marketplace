import { PRODUCT_VIDEOS, availableProductVideo, type ProductVideoSource } from '../lib/productVideos';
import type { UkProductKey } from './ukMarket';
import { ukBikeText } from './ukNames';

export type UkProductVideo = ProductVideoSource;
export const UK_PRODUCT_VIDEOS: Partial<Record<UkProductKey, UkProductVideo>> = PRODUCT_VIDEOS;

const ukVideo = (video: ProductVideoSource | undefined) => video && { ...video, title: ukBikeText(video.title) };

export const availableUkProductVideo = (productKey: UkProductKey) => productKey === 'fold'
  ? undefined
  : ukVideo(availableProductVideo(productKey));
