/* A thin layer over WebGL2: programs, meshes, render targets. No library. */

export function program(gl, vs, fs, name) {
  const make = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const v = make(gl.VERTEX_SHADER, vs), f = make(gl.FRAGMENT_SHADER, fs), p = gl.createProgram();
  gl.attachShader(p, v); gl.attachShader(p, f);
  gl.linkProgram(p);
  let uniforms = null;
  const ready = () => {
    if (uniforms) return;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`${name}: ${gl.getShaderInfoLog(v) || ''} ${gl.getShaderInfoLog(f) || ''} ${gl.getProgramInfoLog(p) || ''}`);
    uniforms = {};
    let unit = 0;
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const u = gl.getActiveUniform(p, i), key = u.name.replace(/\[0\]$/, '');
      const sampler = u.type === gl.SAMPLER_2D || u.type === gl.SAMPLER_2D_SHADOW || u.type === gl.SAMPLER_2D_ARRAY;
      uniforms[key] = { loc: gl.getUniformLocation(p, u.name), type: u.type, size: u.size, unit: sampler ? unit++ : -1 };
    }
  };
  return {
    p,
    use(values) {
      const first = !uniforms;
      ready();
      gl.useProgram(p);
      if (first) for (const k in uniforms) if (uniforms[k].unit >= 0) gl.uniform1i(uniforms[k].loc, uniforms[k].unit);     // no two kinds of texture may share a unit
      this.set(values);
    },
    set(values) {
      for (const k in values) {
        const u = uniforms[k], x = values[k];
        if (!u || x == null) continue;
        switch (u.type) {
          case gl.FLOAT: u.size > 1 ? gl.uniform1fv(u.loc, x) : gl.uniform1f(u.loc, x); break;
          case gl.FLOAT_VEC2: gl.uniform2fv(u.loc, x); break;
          case gl.FLOAT_VEC3: gl.uniform3fv(u.loc, x); break;
          case gl.FLOAT_VEC4: gl.uniform4fv(u.loc, x); break;
          case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.loc, false, x); break;
          case gl.INT: gl.uniform1i(u.loc, x); break;
          default: gl.activeTexture(gl.TEXTURE0 + u.unit); gl.bindTexture(u.type === gl.SAMPLER_2D_ARRAY ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, x); gl.uniform1i(u.loc, u.unit);
        }
      }
    },
  };
}

/** attrs: [[location, size, type, normalized, offset, divisor?], ...] over one interleaved buffer. */
export function buffer(gl, data) {
  const b = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  return b;
}
export function vao(gl, sets, index) {
  const a = gl.createVertexArray();
  gl.bindVertexArray(a);
  for (const { buf, stride, attrs, divisor = 0 } of sets) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    for (const [loc, size, type, normalized, offset] of attrs) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, type, normalized, stride, offset);
      if (divisor) gl.vertexAttribDivisor(loc, divisor);
    }
  }
  if (index) {
    const e = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
  }
  gl.bindVertexArray(null);
  return a;
}

export function texture(gl, w, h, { internal = gl.RGBA8, format = gl.RGBA, type = gl.UNSIGNED_BYTE, data = null, filter = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE, mips = false } = {}) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  if (mips) gl.generateMipmap(gl.TEXTURE_2D);
  return t;
}

/** A plain colour target. */
export function target(gl, w, h) {
  const tex = texture(gl, w, h), fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  return { w, h, tex, fbo, free() { gl.deleteTexture(tex); gl.deleteFramebuffer(fbo); } };
}

/** The scene's target: multisampled colour and depth, resolved into textures. */
export function sceneTarget(gl, w, h, samples) {
  const ms = gl.createFramebuffer(), rc = gl.createRenderbuffer(), rd = gl.createRenderbuffer();
  const n = Math.min(samples, gl.getParameter(gl.MAX_SAMPLES));
  gl.bindRenderbuffer(gl.RENDERBUFFER, rc);
  gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA8, w, h);
  gl.bindRenderbuffer(gl.RENDERBUFFER, rd);
  gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h);
  gl.bindFramebuffer(gl.FRAMEBUFFER, ms);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rc);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rd);
  const color = texture(gl, w, h);
  const depth = texture(gl, w, h, { internal: gl.DEPTH_COMPONENT24, format: gl.DEPTH_COMPONENT, type: gl.UNSIGNED_INT, filter: gl.NEAREST });
  const out = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, out);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
  return {
    w, h, fbo: ms, color, depth,
    resolve() {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, out);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    },
    free() {
      gl.deleteFramebuffer(ms); gl.deleteFramebuffer(out); gl.deleteRenderbuffer(rc); gl.deleteRenderbuffer(rd);
      gl.deleteTexture(color); gl.deleteTexture(depth);
    },
  };
}

/** The sun's depth map, read back with hardware comparison. */
export function shadowTarget(gl, size) {
  const tex = texture(gl, size, size, { internal: gl.DEPTH_COMPONENT24, format: gl.DEPTH_COMPONENT, type: gl.UNSIGNED_INT, filter: gl.LINEAR });
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
  gl.drawBuffers([gl.NONE]);
  gl.readBuffer(gl.NONE);
  return { size, tex, fbo, free() { gl.deleteTexture(tex); gl.deleteFramebuffer(fbo); } };
}

const aniso = (gl, target) => { const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(target, e.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(e.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); };
/** A picture as a texture. srgb: its colours are decoded by the hardware. */
export function picture(gl, image, { srgb = false, wrapS = gl.CLAMP_TO_EDGE, wrapT = gl.CLAMP_TO_EDGE } = {}) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapS);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapT);
  aniso(gl, gl.TEXTURE_2D); image.close?.();
  return t;
}
/** Equal layers: one picture for each, or a tall picture that is cut up here. */
export async function layers(gl, image, w, h, n, { srgb = false, repeat = false } = {}) {
  const t = gl.createTexture(), T = gl.TEXTURE_2D_ARRAY, cut = Array.isArray(image) ? image : await Promise.all(Array.from({ length: n }, (_, i) => createImageBitmap(image, 0, i * h, w, h, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })));
  w = cut[0].width; h = cut[0].height; gl.bindTexture(T, t);
  gl.texStorage3D(T, Math.floor(Math.log2(Math.max(w, h))) + 1, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, w, h, n);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  cut.forEach((b, i) => { gl.texSubImage3D(T, 0, 0, 0, i, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); b.close(); });
  gl.generateMipmap(T);
  gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(T, k, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
  aniso(gl, T);
  return t;
}
/** A picture's pixels, without colour management or premultiplying. half: at half size, for small screens with little memory. */
export async function load(url, half = false) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const o = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }, b = await createImageBitmap(await r.blob(), o); if (!half) return b;
  const s = await createImageBitmap(b, { ...o, resizeWidth: b.width >> 1, resizeHeight: b.height >> 1, resizeQuality: 'medium' }); b.close(); return s;
}
