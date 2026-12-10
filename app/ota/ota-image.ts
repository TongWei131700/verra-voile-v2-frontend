import { publicAsset } from '../../utils/public-asset';

export function otaImage(url: string) {
  return url.startsWith('/') ? publicAsset(url as `/${string}`) : url;
}
