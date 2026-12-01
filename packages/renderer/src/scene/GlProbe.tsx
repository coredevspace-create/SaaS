import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';

/**
 * Identifie le véritable pilote WebGL utilisé PAR LE RENDU.
 *
 * C'est le piège central du banc GPU : Chrome retombe silencieusement sur
 * SwiftShader (rastérisation logicielle) dès que le GPU n'est pas utilisable
 * — pilote absent, /dev/dri non monté, drapeau manquant. Le rendu aboutit, les
 * images sont justes, et on mesure du CPU en croyant mesurer du GPU.
 *
 * On lit donc la chaîne dans le MÊME contexte que celui qui dessine, et on la
 * sort par console.log : `renderMedia` la remonte via `onBrowserLog`, ce qui
 * permet au banc d'échouer avant de publier un chiffre faux.
 *
 * Monté uniquement quand `probeGl` est vrai : aucun bruit dans les rendus
 * de production.
 */
export const GlProbe: React.FC = () => {
  const gl = useThree((s) => s.gl);

  useEffect(() => {
    try {
      const ctx = gl.getContext() as WebGLRenderingContext;
      const ext = ctx.getExtension('WEBGL_debug_renderer_info');
      const info = {
        // Non masqués : le vrai pilote, pas la chaîne générique du navigateur.
        unmaskedRenderer: ext ? String(ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : null,
        unmaskedVendor: ext ? String(ctx.getParameter(ext.UNMASKED_VENDOR_WEBGL)) : null,
        renderer: String(ctx.getParameter(ctx.RENDERER)),
        vendor: String(ctx.getParameter(ctx.VENDOR)),
        version: String(ctx.getParameter(ctx.VERSION)),
        extensionAvailable: Boolean(ext),
      };
      // Préfixe stable : c'est ce que le banc cherche dans les logs.
      console.log('[glprobe]' + JSON.stringify(info));
    } catch (e) {
      console.log('[glprobe]' + JSON.stringify({ error: String(e) }));
    }
  }, [gl]);

  return null;
};
