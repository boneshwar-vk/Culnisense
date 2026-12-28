// The pan finder away from the page's own thread, so that what floats does not stutter while a picture is searched.
import { cameraOf, edges, find, follow, told } from './panfind.js';
onmessage = ({ data: d }) => {
  const cam = cameraOf(d.head, d.w, d.h, { eye: d.eye, off: d.off }), levels = edges(new Uint8ClampedArray(d.rgba), d.w, d.h);
  if (d.box) return postMessage({ id: d.id, cam: cam.p, pan: told(levels, cam, d.box, d.y) });      // the model has said where to look
  postMessage({ id: d.id, cam: cam.p, pan: d.pan ? follow(levels, cam, d.pan) : find(levels, cam, d.y, d.near, d.sizes) });
};
