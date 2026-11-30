import * as THREE from 'three';

/**
 * Decode large images off the main thread (createImageBitmap) so swapping in the
 * 4K/8K 360° photo doesn't freeze a frame. Falls back to the normal loader.
 */
export function loadTexture(url: string): Promise<THREE.Texture> {
  if (typeof createImageBitmap === 'undefined') {
    return new THREE.TextureLoader().loadAsync(url);
  }
  const loader = new THREE.ImageBitmapLoader();
  loader.setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none' });
  return loader.loadAsync(url).then((bitmap) => {
    const t = new THREE.Texture(bitmap as ImageBitmap);
    t.flipY = false; // already flipped during decode
    t.needsUpdate = true;
    return t;
  });
}
