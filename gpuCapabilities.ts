import { PerformanceMode } from '../types/horizon';

export interface WebGlCapabilities {
  supported: boolean;
  isSoftwareGl: boolean;
  rendererName: string;
  gpuTier: 'high' | 'balanced' | 'fallback';
  maxDpr: number;
}

let cachedCapabilities: WebGlCapabilities | null = null;

export function detectWebGlCapabilities(): WebGlCapabilities {
  if (cachedCapabilities) return cachedCapabilities;
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      supported: false,
      isSoftwareGl: true,
      rendererName: 'Unavailable (SSR)',
      gpuTier: 'fallback',
      maxDpr: 1,
    };
  }

  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl2', { powerPreference: 'high-performance' }) as WebGL2RenderingContext | null) ||
      (canvas.getContext('webgl') as WebGLRenderingContext | null);

    if (!gl) {
      cachedCapabilities = {
        supported: false,
        isSoftwareGl: true,
        rendererName: 'WebGL Not Supported',
        gpuTier: 'fallback',
        maxDpr: 1,
      };
      return cachedCapabilities;
    }

    let rendererName = String(gl.getParameter(gl.RENDERER) || 'WebGL Renderer');
    const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
    if (debugExt) {
      const unmasked = gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL);
      if (typeof unmasked === 'string' && unmasked.trim()) {
        rendererName = unmasked.trim();
      }
    }

    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererName);
    const loseExt = gl.getExtension('WEBGL_lose_context');
    if (loseExt) {
      loseExt.loseContext();
    }

    const deviceDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    cachedCapabilities = {
      supported: true,
      isSoftwareGl,
      rendererName,
      gpuTier: isSoftwareGl ? 'balanced' : 'high',
      maxDpr: isSoftwareGl ? 1 : Math.min(deviceDpr, 2),
    };
    return cachedCapabilities;
  } catch {
    cachedCapabilities = {
      supported: false,
      isSoftwareGl: true,
      rendererName: 'WebGL Probe Failed',
      gpuTier: 'fallback',
      maxDpr: 1,
    };
    return cachedCapabilities;
  }
}

export interface RenderQualityConfig {
  useWebGl: boolean;
  isSoftwareGl: boolean;
  dpr: number;
  antialias: boolean;
  starCount: number;
  reducedMotion: boolean;
}

export function resolveRenderQuality(
  performanceMode: PerformanceMode = 'auto',
  reducedMotion = false,
  caps: WebGlCapabilities = detectWebGlCapabilities()
): RenderQualityConfig {
  const prefersReduced =
    reducedMotion ||
    (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  if (!caps.supported) {
    return {
      useWebGl: false,
      isSoftwareGl: true,
      dpr: 1,
      antialias: false,
      starCount: 0,
      reducedMotion: prefersReduced,
    };
  }

  const isBalanced = performanceMode === 'balanced' || (performanceMode === 'auto' && caps.isSoftwareGl);
  return {
    useWebGl: true,
    isSoftwareGl: caps.isSoftwareGl,
    dpr: isBalanced ? 1 : caps.maxDpr,
    antialias: !isBalanced && !caps.isSoftwareGl,
    starCount: isBalanced ? 220 : 650,
    reducedMotion: prefersReduced,
  };
}
