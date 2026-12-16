// Redes que o robô consulta. As lojas de cada rede ficam no banco (catalog_stores).
// Só entra aqui rede que autorizou a coleta (PLANEJAMENTO.md, fase 6).

import type { VtexSite } from './vtex.ts';

export type Chain = VtexSite & {
  /** Quantos dos mais vendidos entram no catálogo. */
  topCount: number;
};

export const CHAINS: Record<string, Chain> = {
  // Boa Supermercados: coleção 2680, "Mais Vendidos".
  boa: { host: 'boa.vtexcommercestable.com.br', collection: '2680', topCount: 500 },
};
