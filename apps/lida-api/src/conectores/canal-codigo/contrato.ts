// Contrato do envio. Regra e rota só conhecem isto (ADR-002 §1).
export type Mensagem = { tipo: 'codigo' | 'confirmacao_2fa'; segredo: string };
export interface CanalCodigo {
  enviar(destino: string, mensagem: Mensagem): Promise<void>;
}

let canal: CanalCodigo | null = null;
export const definirCanal = (c: CanalCodigo) => { canal = c; };
export const canalAtual = () => canal;
