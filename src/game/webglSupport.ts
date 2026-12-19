import * as THREE from 'three';

let cachedSoftwareGl: boolean | null = null;

/**
 * Probes once whether the current browser uses a software WebGL rasterizer
 * without ever calling WEBGL_lose_context.loseContext(), which Chromium
 * penalizes as a page-caused context loss and can block WebGL for the origin.
 */
export function detectSoftwareGl(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  if (typeof document === 'undefined') {
    cachedSoftwareGl = true;
    return true;
  }
  try {
    const probeCanvas = document.createElement('canvas');
    probeCanvas.width = 1;
    probeCanvas.height = 1;
    const gl =
      (probeCanvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (probeCanvas.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareGl;
  } catch {
    cachedSoftwareGl = true;
    return true;
  }
}

export interface SafeRendererOptions {
  antialias: boolean;
  alpha?: boolean;
  onContextLost?: () => void;
  onContextRestored?: () => void;
}

/**
 * Creates a Three.js WebGLRenderer with progressive fallbacks and context-loss listeners
 * so transient GPU resets or restricted browser profiles never crash the app.
 */
export function createSafeWebGLRenderer(options: SafeRendererOptions): THREE.WebGLRenderer | null {
  const attempts: THREE.WebGLRendererParameters[] = [
    {
      antialias: options.antialias,
      alpha: Boolean(options.alpha),
      powerPreference: 'high-performance',
    },
    {
      antialias: false,
      alpha: Boolean(options.alpha),
      powerPreference: 'default',
      failIfMajorPerformanceCaveat: false,
    },
  ];

  for (const params of attempts) {
    try {
      const renderer = new THREE.WebGLRenderer(params);
      renderer.domElement.addEventListener(
        'webglcontextlost',
        (event) => {
          event.preventDefault();
          options.onContextLost?.();
        },
        false,
      );
      renderer.domElement.addEventListener(
        'webglcontextrestored',
        () => {
          options.onContextRestored?.();
        },
        false,
      );
      return renderer;
    } catch {
      // Try next fallback configuration
    }
  }

  return null;
}
