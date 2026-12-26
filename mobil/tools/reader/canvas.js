export const createCanvas = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });
export const contextOf = (c) => c.getContext("2d", { willReadFrequently: true });
