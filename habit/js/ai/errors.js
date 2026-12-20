/** Erro de IA já traduzido. `kind`: chave, saldo, limite, rede, servico, modelo, recusa, memoria, parado, outro. */
export class AiError extends Error {
  constructor(kind, message) {
    super(message);
    this.name = 'AiError';
    this.kind = kind;
  }
}
