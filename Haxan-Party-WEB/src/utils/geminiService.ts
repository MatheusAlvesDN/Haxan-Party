// Geração de temas com IA — agora feita no servidor (a chave do Gemini não fica mais no dispositivo).
// Arquivo compartilhado entre ito-web e ito-app — mantenha os dois iguais.
import { api, ApiError, type GameId } from '../services/api';

async function generate(kind: GameId, promptInput: string): Promise<any> {
  try {
    const { result } = await api.generateWithAI(kind, promptInput);
    return result;
  } catch (err) {
    if (err instanceof ApiError) {
      if (err.status === 401) throw new Error('Entre na sua conta (ou como convidado) para gerar temas com IA.');
      throw new Error(err.message);
    }
    throw new Error('Sem conexão com o servidor. Tente novamente.');
  }
}

export const generateItoTheme = (promptInput: string) => generate('classic', promptInput);
export const generateWhoAmITheme = (promptInput: string) => generate('whoami', promptInput);
export const generateImpostorTheme = (promptInput: string) => generate('impostor', promptInput);
export const generateWhatDoYouKnowTheme = (promptInput: string) => generate('whatdoyouknow', promptInput);
export const generateTranslatorTheme = (promptInput: string) => generate('translator', promptInput);
export const generateSuperTrunfoTheme = (promptInput: string) => generate('supertrunfo', promptInput);
