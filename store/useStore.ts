import { create } from 'zustand';
import { Jogador, Time, RankingJogador, RankingTime } from '../types';

const MAX_SNAPSHOTS = 5;

export interface Regras {
  congelar: boolean;
  senha: boolean;
  mulher: boolean;
}

export interface Evento {
  id: string;
  hora: number;
  texto: string;
}

const REGRAS_PADRAO: Regras = { congelar: true, senha: true, mulher: false };

interface StoreState {
  jogadores: Jogador[];
  peladaIniciada: boolean;
  jogadoresPorTime: number;
  regras: Regras;
  fila: Time[];
  timeEmQuadra1: Time | null;
  timeEmQuadra2: Time | null;
  rankingJogadores: RankingJogador[];
  rankingTimes: RankingTime[];
  historicoSnapshots: Partial<StoreState>[];
  eventos: Evento[];
  senhaAdmin: string | null;

  adicionarJogador: (nome: string, mulher?: boolean) => void;
  editarJogador: (id: string, novoNome: string, mulher?: boolean) => void;
  removerJogador: (id: string) => void;
  iniciarPelada: (jogadoresPorTime: number, regras: Regras, senha: string | null) => void;
  remontarTimes: (jogadoresPorTime: number) => void;
  atualizarRegras: (regras: Regras, novaSenha: string | null) => void;
  registrarVitoria: (timeVencedorId: string) => void;
  desfazerUltimaVitoria: () => void;
  substituirJogador: (timeId: string, jogadorSaiId: string, jogadorEntraId: string) => void;
  trocarJogadores: (timeAId: string, jogadorAId: string, timeBId: string, jogadorBId: string) => void;
  moverJogadorParaFila: (timeId: string, jogadorId: string) => void;
  moverJogadorParaFilaComSubstituto: (timeId: string, jogadorId: string) => void;
  encerrarPelada: () => void;
  validarSenha: (senha: string) => boolean;
}

function gerarId(): string {
  return Math.random().toString(36).substring(2, 10);
}

function evento(texto: string): Evento {
  return { id: gerarId(), hora: Date.now(), texto };
}

function nomes(time: Time): string {
  return time.jogadores.map((j) => j.nome).join(', ');
}

function descreverTime(time: Time): string {
  return `Time ${time.numero} (${nomes(time)})`;
}

function descreverRegras(r: Regras): string {
  return `congelar ${r.congelar ? 'ligado' : 'desligado'}, senha ${r.senha ? 'ligada' : 'desligada'}, 1 mulher por time ${r.mulher ? 'ligado' : 'desligado'}`;
}

function salvar(state: Partial<StoreState>) {
  try {
    const atual = carregar();
    const novo = { ...atual, ...state };
    const { adicionarJogador, editarJogador, removerJogador,
      iniciarPelada, remontarTimes, atualizarRegras, registrarVitoria, substituirJogador,
      trocarJogadores, moverJogadorParaFila, moverJogadorParaFilaComSubstituto,
      encerrarPelada, desfazerUltimaVitoria, validarSenha, ...dados } = novo as any;
    localStorage.setItem('matchpoint-storage', JSON.stringify(dados));
  } catch (e) { }
}

function carregar() {
  try {
    const raw = localStorage.getItem('matchpoint-storage');
    if (raw) return JSON.parse(raw);
  } catch (e) { }
  return {};
}

function paraQuadra(time: Time): Time {
  return { ...time, vitoriasSeguidas: 0, congelado: false };
}

function temMulher(time: Time): boolean {
  return time.jogadores.some((j) => j.mulher);
}

function contarMulheres(time: Time): number {
  return time.jogadores.filter((j) => j.mulher).length;
}

function equilibrarFila(
  fila: Time[], ativo: boolean
): { fila: Time[]; trocas: string[] } {
  const trocas: string[] = [];
  if (!ativo) return { fila, trocas };
  const atual = [...fila];

  for (let i = 0; i < atual.length; i++) {
    if (atual[i].congelado) continue;

    let sobrando = contarMulheres(atual[i]) - 1;
    while (sobrando > 0) {
      let idxDoador = -1;
      for (let j = i + 1; j < atual.length; j++) {
        if (!atual[j].congelado && atual[j].jogadores.length > 0 && !temMulher(atual[j])) {
          idxDoador = j;
          break;
        }
      }
      if (idxDoador < 0) break;

      const time = atual[i];
      const doador = atual[idxDoador];
      const qtd = Math.min(sobrando, doador.jogadores.length);

      const idxsMulheres: number[] = [];
      for (let k = time.jogadores.length - 1; k >= 0 && idxsMulheres.length < qtd; k--) {
        if (time.jogadores[k].mulher) idxsMulheres.push(k);
      }
      const idxsHomens: number[] = [];
      for (let k = doador.jogadores.length - 1; k >= 0 && idxsHomens.length < qtd; k--) {
        idxsHomens.push(k);
      }

      const mulheres = idxsMulheres.map((k) => time.jogadores[k]);
      const homens = idxsHomens.map((k) => doador.jogadores[k]);

      const novosJogadoresTime = time.jogadores.map((j, k) => {
        const pos = idxsMulheres.indexOf(k);
        return pos >= 0 ? homens[pos] : j;
      });
      const novosJogadoresDoador = doador.jogadores.map((j, k) => {
        const pos = idxsHomens.indexOf(k);
        return pos >= 0 ? mulheres[pos] : j;
      });

      trocas.push(
        `⚖️ Time ${time.numero} tinha ${sobrando + 1} mulheres: ${homens.map((h) => h.nome).join(' e ')} subiu para completar o time, e ${mulheres.map((m) => m.nome).join(' e ')} desceu para o Time ${doador.numero} (regra de 1 mulher por time)`
      );

      atual[i] = { ...time, jogadores: novosJogadoresTime };
      atual[idxDoador] = { ...doador, jogadores: novosJogadoresDoador };
      sobrando -= qtd;
    }
  }

  return { fila: atual, trocas };
}

function montarTimes(jogadores: Jogador[], porTime: number, exigirMulher: boolean): Time[] {
  const qtd = Math.ceil(jogadores.length / porTime);
  const grupos: Jogador[][] = Array.from({ length: qtd }, () => []);
  let restantes = [...jogadores];

  if (exigirMulher) {
    const mulheres = jogadores.filter((j) => j.mulher).slice(0, qtd);
    mulheres.forEach((m, i) => grupos[i].push(m));
    const usadas = new Set(mulheres.map((m) => m.id));
    restantes = jogadores.filter((j) => !usadas.has(j.id));
  }

  let cursor = 0;
  for (const grupo of grupos) {
    while (grupo.length < porTime && cursor < restantes.length) {
      grupo.push(restantes[cursor++]);
    }
  }

  const times: Time[] = grupos
    .filter((g) => g.length > 0)
    .map((grupo, idx) => ({
      id: gerarId(),
      numero: idx + 1,
      jogadores: grupo,
      vitorias: 0,
      vitoriasSeguidas: 0,
      congelado: false,
    }));

  return equilibrarFila(times, exigirMulher).fila;
}

function aplicarRegraMulher(
  perdedor: Time, fila: Time[], entram: number, ativo: boolean
): { perdedor: Time; fila: Time[]; trocas: string[] } {
  const trocas: string[] = [];
  if (!ativo) return { perdedor, fila, trocas };
  let perdedorAtual = perdedor;
  const filaAtual = [...fila];
  const limite = Math.min(entram, filaAtual.length);

  for (let i = 0; i < limite; i++) {
    const entrante = filaAtual[i];
    if (entrante.congelado || entrante.jogadores.length === 0 || temMulher(entrante)) continue;
    const idxHomem = entrante.jogadores.length - 1;
    const homem = entrante.jogadores[idxHomem];

    let idxOrigem = -1;
    for (let k = filaAtual.length - 1; k >= limite; k--) {
      if (!filaAtual[k].congelado && temMulher(filaAtual[k])) {
        idxOrigem = k;
        break;
      }
    }

    if (idxOrigem >= 0) {
      const origem = filaAtual[idxOrigem];
      const idxMulherOrigem = origem.jogadores.findIndex((j) => j.mulher);
      const mulherOrigem = origem.jogadores[idxMulherOrigem];
      trocas.push(
        `⭐ ${mulherOrigem.nome} (que esperava no Time ${origem.numero}) foi para o Time ${entrante.numero}; ${homem.nome} fez o caminho inverso (regra de 1 mulher por time)`
      );
      filaAtual[idxOrigem] = {
        ...origem,
        jogadores: origem.jogadores.map((j, k) => (k === idxMulherOrigem ? homem : j)),
      };
      filaAtual[i] = {
        ...entrante,
        jogadores: entrante.jogadores.map((j, k) => (k === idxHomem ? mulherOrigem : j)),
      };
      continue;
    }

    const idxMulher = perdedorAtual.jogadores.findIndex((j) => j.mulher);
    if (idxMulher < 0) break;
    const mulher = perdedorAtual.jogadores[idxMulher];
    trocas.push(
      `⭐ ${mulher.nome} saiu do Time ${perdedor.numero} e foi para o Time ${entrante.numero}; ${homem.nome} fez o caminho inverso (regra de 1 mulher por time)`
    );
    perdedorAtual = {
      ...perdedorAtual,
      jogadores: perdedorAtual.jogadores.map((j, k) => (k === idxMulher ? homem : j)),
    };
    filaAtual[i] = {
      ...entrante,
      jogadores: entrante.jogadores.map((j, k) => (k === idxHomem ? mulher : j)),
    };
  }

  return { perdedor: perdedorAtual, fila: filaAtual, trocas };
}

function sincronizarRanking(rankingAtual: RankingJogador[], jogadoresAtivos: Jogador[]): RankingJogador[] {
  const novoRanking = [...rankingAtual];
  for (const j of jogadoresAtivos) {
    if (!novoRanking.find((r) => r.id === j.id)) {
      novoRanking.push({ id: j.id, nome: j.nome, vitorias: 0 });
    }
  }
  return novoRanking;
}

function atualizarRankingJogadores(ranking: RankingJogador[], vencedores: Jogador[]): RankingJogador[] {
  return ranking.map((r) =>
    vencedores.find((v) => v.id === r.id) ? { ...r, vitorias: r.vitorias + 1 } : r
  );
}

function atualizarRankingTimes(rankingTimes: RankingTime[], vencedor: Time): RankingTime[] {
  const idsVencedor = vencedor.jogadores.map(j => j.id).sort().join('|');
  const existente = rankingTimes.find((r) =>
    r.jogadores.map(j => j.id).sort().join('|') === idsVencedor
  );
  if (existente) {
    return rankingTimes.map((r) => {
      const mesmaComposicao = r.jogadores.map(j => j.id).sort().join('|') === idsVencedor;
      return mesmaComposicao ? { ...r, vitorias: r.vitorias + 1 } : r;
    });
  }
  return [...rankingTimes, {
    timeId: vencedor.id,
    numero: vencedor.numero,
    jogadores: vencedor.jogadores,
    vitorias: 1,
  }];
}

function completarTimeIncompleto(
  perdedor: Time, fila: Time[], jogadoresPorTime: number, priorizarMulher: boolean
): { perdedorFinal: Time; filaFinal: Time[] } {
  if (fila.length === 0) return { perdedorFinal: perdedor, filaFinal: fila };
  let filaWork = [...fila];
  let perdedorAtual = { ...perdedor, jogadores: [...perdedor.jogadores] };
  for (let i = filaWork.length - 1; i >= 0; i--) {
    if (filaWork[i].congelado) continue;
    if (filaWork[i].jogadores.length >= jogadoresPorTime) continue;
    if (perdedorAtual.jogadores.length === 0) break;
    const faltam = jogadoresPorTime - filaWork[i].jogadores.length;
    const qtdEmprestar = Math.min(faltam, perdedorAtual.jogadores.length);
    let doadores = perdedorAtual.jogadores;
    if (priorizarMulher) {
      const mulheres = doadores.filter((j) => j.mulher);
      const homens = doadores.filter((j) => !j.mulher);
      doadores = temMulher(filaWork[i]) ? [...homens, ...mulheres] : [...mulheres, ...homens];
    }
    const emprestados = doadores.slice(0, qtdEmprestar);
    perdedorAtual = { ...perdedorAtual, jogadores: doadores.slice(qtdEmprestar) };
    filaWork[i] = { ...filaWork[i], jogadores: [...filaWork[i].jogadores, ...emprestados] };
  }
  return { perdedorFinal: perdedorAtual, filaFinal: filaWork };
}

const dadosSalvos = carregar();

export const useStore = create<StoreState>((set, get) => ({
  jogadores: dadosSalvos.jogadores || [],
  peladaIniciada: dadosSalvos.peladaIniciada || false,
  jogadoresPorTime: dadosSalvos.jogadoresPorTime || 4,
  regras: dadosSalvos.regras || {
    congelar: true,
    senha: !!dadosSalvos.senhaAdmin,
    mulher: !!dadosSalvos.exigirMulher,
  },
  fila: dadosSalvos.fila || [],
  timeEmQuadra1: dadosSalvos.timeEmQuadra1 || null,
  timeEmQuadra2: dadosSalvos.timeEmQuadra2 || null,
  rankingJogadores: dadosSalvos.rankingJogadores || [],
  rankingTimes: dadosSalvos.rankingTimes || [],
  historicoSnapshots: dadosSalvos.historicoSnapshots || [],
  eventos: dadosSalvos.eventos || [],
  senhaAdmin: dadosSalvos.senhaAdmin || null,

  validarSenha: (senha) => {
    const { senhaAdmin } = get();
    return senhaAdmin === senha;
  },

  adicionarJogador: (nome, mulher) => {
    const novoJogador: Jogador = { id: gerarId(), nome, vitorias: 0, ...(mulher ? { mulher: true } : {}) };
    set((s) => {
      const jogadores = [...s.jogadores, novoJogador];
      const rankingJogadores = sincronizarRanking(s.rankingJogadores, jogadores);
      if (!s.peladaIniciada) {
        salvar({ jogadores, rankingJogadores });
        return { jogadores, rankingJogadores };
      }
      let novaFila = [...s.fila];
      let numeroDestino: number;
      const idxIncompleto = novaFila.findIndex(
        (t) => !t.congelado && t.jogadores.length < s.jogadoresPorTime
      );
      if (idxIncompleto >= 0) {
        numeroDestino = novaFila[idxIncompleto].numero;
        novaFila[idxIncompleto] = {
          ...novaFila[idxIncompleto],
          jogadores: [...novaFila[idxIncompleto].jogadores, novoJogador],
        };
      } else {
        const proximoNumero = Math.max(
          ...novaFila.map(t => t.numero),
          s.timeEmQuadra1?.numero || 0,
          s.timeEmQuadra2?.numero || 0,
        ) + 1;
        numeroDestino = proximoNumero;
        novaFila.push({
          id: gerarId(), numero: proximoNumero,
          jogadores: [novoJogador], vitorias: 0,
          vitoriasSeguidas: 0, congelado: false,
        });
      }
      const eventos = [
        ...s.eventos,
        evento(`➕ ${nome}${mulher ? ' ⭐' : ''} entrou na pelada (Time ${numeroDestino})`),
      ];
      salvar({ jogadores, rankingJogadores, fila: novaFila, eventos });
      return { jogadores, rankingJogadores, fila: novaFila, eventos };
    });
  },

  editarJogador: (id, novoNome, mulher) => {
    set((s) => {
      const antigo = s.jogadores.find((j) => j.id === id);
      const partes: string[] = [];
      if (antigo && antigo.nome !== novoNome) {
        partes.push(`nome alterado de "${antigo.nome}" para "${novoNome}"`);
      }
      if (antigo && mulher !== undefined && !!antigo.mulher !== mulher) {
        partes.push(mulher ? 'marcada como mulher ⭐' : 'desmarcada como mulher');
      }
      const eventos = s.peladaIniciada && partes.length > 0
        ? [...s.eventos, evento(`✏️ Jogador editado (${antigo?.nome}): ${partes.join('; ')}`)]
        : s.eventos;

      const atualizar = (j: Jogador): Jogador =>
        j.id === id ? { ...j, nome: novoNome, mulher: mulher ?? j.mulher } : j;
      const jogadores = s.jogadores.map(atualizar);
      const rankingJogadores = s.rankingJogadores.map((r) => r.id === id ? { ...r, nome: novoNome } : r);
      const atualizarNoTime = (t: Time | null): Time | null => {
        if (!t) return null;
        return { ...t, jogadores: t.jogadores.map(atualizar) };
      };
      const newState = {
        jogadores,
        rankingJogadores,
        timeEmQuadra1: atualizarNoTime(s.timeEmQuadra1),
        timeEmQuadra2: atualizarNoTime(s.timeEmQuadra2),
        fila: s.fila.map(t => atualizarNoTime(t) as Time),
        eventos,
      };
      salvar(newState);
      return newState;
    });
  },

  removerJogador: (id) => {
    set((s) => {
      const removido = s.jogadores.find((j) => j.id === id);
      const jogadores = s.jogadores.filter((j) => j.id !== id);
      if (!s.peladaIniciada) {
        salvar({ jogadores });
        return { jogadores };
      }
      const estaEmQuadra =
        s.timeEmQuadra1?.jogadores.some(j => j.id === id) ||
        s.timeEmQuadra2?.jogadores.some(j => j.id === id);
      if (estaEmQuadra) return s;

      const filaCongelado = s.fila.filter(t => t.congelado);
      const filaSemCongelado = s.fila
        .filter(t => !t.congelado)
        .map(t => ({ ...t, jogadores: t.jogadores.filter(j => j.id !== id) }));

      const todosJogadores: Jogador[] = [];
      filaSemCongelado.forEach(t => todosJogadores.push(...t.jogadores));

      const novaFila: Time[] = [];
      let cursor = 0;
      for (const timeOriginal of filaSemCongelado) {
        const grupo = todosJogadores.slice(cursor, cursor + s.jogadoresPorTime);
        if (grupo.length > 0) {
          novaFila.push({ ...timeOriginal, jogadores: grupo });
          cursor += s.jogadoresPorTime;
        }
      }

      const sobras = todosJogadores.slice(cursor);
      if (sobras.length > 0 && novaFila.length > 0) {
        novaFila[novaFila.length - 1] = {
          ...novaFila[novaFila.length - 1],
          jogadores: [...novaFila[novaFila.length - 1].jogadores, ...sobras],
        };
      }

      const filaFinal = [...filaCongelado, ...novaFila];
      const eventos = [
        ...s.eventos,
        evento(`🗑️ ${removido?.nome ?? 'Jogador'} foi removido da pelada`),
      ];
      const newState = {
        jogadores,
        timeEmQuadra1: s.timeEmQuadra1,
        timeEmQuadra2: s.timeEmQuadra2,
        fila: filaFinal,
        historicoSnapshots: [],
        eventos,
      };
      salvar(newState);
      return newState;
    });
  },

  iniciarPelada: (jogadoresPorTime, regras, senha) => {
    const { jogadores } = get();
    const times = montarTimes(jogadores, jogadoresPorTime, regras.mulher);
    const rankingJogadores = sincronizarRanking([], jogadores);
    const eventos = [
      evento(`🏐 Pelada iniciada com ${jogadores.length} jogadores, ${jogadoresPorTime} por time. Regras: ${descreverRegras(regras)}`),
      evento(`📋 Times formados: ${times.map(descreverTime).join(' | ')}`),
    ];
    if (times[0] && times[1]) {
      eventos.push(evento(`⚡ Em quadra: ${descreverTime(times[0])} × ${descreverTime(times[1])}`));
    }
    const newState = {
      peladaIniciada: true,
      jogadoresPorTime,
      regras,
      timeEmQuadra1: times[0] || null,
      timeEmQuadra2: times[1] || null,
      fila: times.slice(2),
      rankingJogadores,
      rankingTimes: [] as RankingTime[],
      historicoSnapshots: [],
      eventos,
      senhaAdmin: regras.senha ? senha : null,
    };
    salvar(newState);
    set(newState);
  },

  remontarTimes: (jogadoresPorTime) => {
    const { jogadores, rankingJogadores, regras, eventos: eventosAtuais } = get();
    const times = montarTimes(jogadores, jogadoresPorTime, regras.mulher);
    const eventos = [
      ...eventosAtuais,
      evento(`🔀 Times remontados com ${jogadoresPorTime} jogadores por time: ${times.map(descreverTime).join(' | ')}`),
    ];
    const newState = {
      jogadoresPorTime,
      timeEmQuadra1: times[0] || null,
      timeEmQuadra2: times[1] || null,
      fila: times.slice(2),
      rankingTimes: [] as RankingTime[],
      rankingJogadores,
      historicoSnapshots: [],
      eventos,
    };
    salvar(newState);
    set(newState);
  },

  atualizarRegras: (regras, novaSenha) => {
    set((s) => {
      const fila = regras.congelar
        ? s.fila
        : s.fila.map((t) => (t.congelado ? { ...t, congelado: false } : t));
      const eventos = [
        ...s.eventos,
        evento(`⚙️ Regras alteradas: ${descreverRegras(regras)}`),
      ];
      const newState = {
        regras,
        fila,
        senhaAdmin: regras.senha ? (novaSenha ?? s.senhaAdmin) : null,
        historicoSnapshots: [],
        eventos,
      };
      salvar(newState);
      return newState;
    });
  },

  registrarVitoria: (timeVencedorId) => {
    set((s) => {
      if (!s.timeEmQuadra1 || !s.timeEmQuadra2) return s;

      const novoSnapshot = {
        timeEmQuadra1: s.timeEmQuadra1,
        timeEmQuadra2: s.timeEmQuadra2,
        fila: s.fila,
        rankingJogadores: s.rankingJogadores,
        rankingTimes: s.rankingTimes,
        jogadores: s.jogadores,
      };
      const historicoSnapshots = [novoSnapshot, ...s.historicoSnapshots].slice(0, MAX_SNAPSHOTS);

      const t1 = s.timeEmQuadra1;
      const t2 = s.timeEmQuadra2;
      const vencedor = t1.id === timeVencedorId ? t1 : t2;
      const perdedor = { ...(t1.id === timeVencedorId ? t2 : t1), vitoriasSeguidas: 0 };

      const rankingJogadores = atualizarRankingJogadores(s.rankingJogadores, vencedor.jogadores);

      const minimoJogadores = s.jogadoresPorTime * 4;
      const temJogadoresSuficientes = s.jogadores.length >= minimoJogadores;
      const novasVitoriasSeguidas = temJogadoresSuficientes ? vencedor.vitoriasSeguidas + 1 : 0;

      const vencedorAtualizado: Time = {
        ...vencedor, id: gerarId(),
        vitorias: vencedor.vitorias + 1,
        vitoriasSeguidas: novasVitoriasSeguidas,
        congelado: false,
      };

      const eventosNovos: Evento[] = [
        evento(
          `🏆 ${descreverTime(vencedor)} venceu o ${descreverTime(perdedor)} — ${vencedorAtualizado.vitorias}ª vitória do time${novasVitoriasSeguidas > 1 ? ` (${novasVitoriasSeguidas} seguidas)` : ''}`
        ),
      ];

      const rankingTimes = atualizarRankingTimes(s.rankingTimes, vencedorAtualizado);
      const filaOriginal = [...s.fila];
      const timeCongeladoEsperando = filaOriginal[0]?.congelado ? filaOriginal[0] : null;
      const filaSemCongeladoBruta = filaOriginal.filter(t => !t.congelado);

      const equilibrioInicio = equilibrarFila(filaSemCongeladoBruta, s.regras.mulher);
      equilibrioInicio.trocas.forEach((t) => eventosNovos.push(evento(t)));
      const filaSemCongelado = equilibrioInicio.fila;

      const timesCompletos = [t1, t2, ...filaOriginal].filter(
        t => t.jogadores.length >= s.jogadoresPorTime
      ).length;
      const deveCongelar = s.regras.congelar && temJogadoresSuficientes && timesCompletos >= 4 && novasVitoriasSeguidas >= 2;

      let proximoT1: Time | null = null;
      let proximoT2: Time | null = null;
      let filaAtualizada: Time[] = [];

      if (deveCongelar) {
        const timeCongelado = { ...vencedorAtualizado, congelado: true };
        eventosNovos.push(evento(`❄️ Time ${vencedorAtualizado.numero} congelado após 2 vitórias seguidas e aguarda na fila`));
        const regra = aplicarRegraMulher(perdedor, filaSemCongelado, 2, s.regras.mulher);
        regra.trocas.forEach((t) => eventosNovos.push(evento(t)));
        const filaRestante = regra.fila.slice(2);
        const { perdedorFinal, filaFinal } = completarTimeIncompleto(regra.perdedor, filaRestante, s.jogadoresPorTime, s.regras.mulher);
        proximoT1 = regra.fila[0] ? paraQuadra(regra.fila[0]) : null;
        proximoT2 = regra.fila[1] ? paraQuadra(regra.fila[1]) : null;
        filaAtualizada = [timeCongelado, ...filaFinal, ...(perdedorFinal.jogadores.length > 0 ? [perdedorFinal] : [])];
      } else if (timeCongeladoEsperando) {
        eventosNovos.push(evento(`❄️ Time ${timeCongeladoEsperando.numero} voltou do congelamento para a quadra`));
        const { perdedorFinal, filaFinal } = completarTimeIncompleto(perdedor, filaSemCongelado, s.jogadoresPorTime, s.regras.mulher);
        filaAtualizada = [...filaFinal, ...(perdedorFinal.jogadores.length > 0 ? [perdedorFinal] : [])];
        proximoT1 = paraQuadra(timeCongeladoEsperando);
        proximoT2 = vencedorAtualizado;
      } else {
        const regra = aplicarRegraMulher(perdedor, filaSemCongelado, 1, s.regras.mulher);
        regra.trocas.forEach((t) => eventosNovos.push(evento(t)));
        const { perdedorFinal, filaFinal } = completarTimeIncompleto(regra.perdedor, regra.fila, s.jogadoresPorTime, s.regras.mulher);
        let filaComTodos = [...filaFinal];
        if (perdedorFinal.jogadores.length > 0) filaComTodos.push(perdedorFinal);
        const idxCompleto = filaComTodos.findIndex(t => !t.congelado && t.jogadores.length >= s.jogadoresPorTime);
        if (idxCompleto >= 0) {
          proximoT2 = paraQuadra(filaComTodos[idxCompleto]);
          filaComTodos = filaComTodos.filter((_, i) => i !== idxCompleto);
        }
        proximoT1 = vencedorAtualizado;
        filaAtualizada = filaComTodos;
      }

      const equilibrioFim = equilibrarFila(filaAtualizada, s.regras.mulher);
      equilibrioFim.trocas.forEach((t) => eventosNovos.push(evento(t)));
      filaAtualizada = equilibrioFim.fila;

      if (proximoT1 && proximoT2) {
        eventosNovos.push(evento(`⚡ Em quadra: ${descreverTime(proximoT1)} × ${descreverTime(proximoT2)}`));
      }

      const newState = {
        timeEmQuadra1: proximoT1,
        timeEmQuadra2: proximoT2,
        fila: filaAtualizada,
        rankingJogadores,
        rankingTimes,
        historicoSnapshots,
        eventos: [...s.eventos, ...eventosNovos],
      };
      salvar(newState);
      return newState;
    });
  },

  desfazerUltimaVitoria: () => {
    set((s) => {
      if (s.historicoSnapshots.length === 0) return s;
      const [ultimo, ...restante] = s.historicoSnapshots;
      const newState = {
        ...ultimo,
        historicoSnapshots: restante,
        eventos: [...s.eventos, evento('↩️ Última vitória desfeita')],
      };
      salvar(newState);
      return newState;
    });
  },

  substituirJogador: (timeId, jogadorSaiId, jogadorEntraId) => {
    set((s) => {
      const jogadorEntra = s.jogadores.find((j) => j.id === jogadorEntraId);
      if (!jogadorEntra) return s;
      const jogadorSai = s.jogadores.find((j) => j.id === jogadorSaiId);
      const timeAlvo = [s.timeEmQuadra1, s.timeEmQuadra2, ...s.fila].find((t) => t?.id === timeId);
      const eventos = jogadorSai && timeAlvo
        ? [...s.eventos, evento(`🔄 Substituição no Time ${timeAlvo.numero}: ${jogadorSai.nome} saiu e ${jogadorEntra.nome} entrou`)]
        : s.eventos;
      const atualizarTime = (t: Time | null): Time | null => {
        if (!t || t.id !== timeId) return t;
        return { ...t, id: gerarId(), vitorias: 0, vitoriasSeguidas: 0, congelado: t.congelado, jogadores: t.jogadores.map((j) => j.id === jogadorSaiId ? jogadorEntra : j) };
      };
      const newState = {
        timeEmQuadra1: atualizarTime(s.timeEmQuadra1),
        timeEmQuadra2: atualizarTime(s.timeEmQuadra2),
        fila: s.fila.map((t) => atualizarTime(t) as Time),
        eventos,
      };
      salvar(newState);
      return newState;
    });
  },

  trocarJogadores: (timeAId, jogadorAId, timeBId, jogadorBId) => {
    set((s) => {
      if (timeAId === timeBId) return s;
      const jogadorA = s.jogadores.find((j) => j.id === jogadorAId);
      const jogadorB = s.jogadores.find((j) => j.id === jogadorBId);
      if (!jogadorA || !jogadorB) return s;
      const todosTimes = [s.timeEmQuadra1, s.timeEmQuadra2, ...s.fila];
      const timeA = todosTimes.find((t) => t?.id === timeAId);
      const timeB = todosTimes.find((t) => t?.id === timeBId);
      if (!timeA || !timeB) return s;
      const atualizarTime = (t: Time | null): Time | null => {
        if (!t) return t;
        if (t.id === timeAId) {
          return { ...t, id: gerarId(), vitorias: 0, vitoriasSeguidas: 0, jogadores: t.jogadores.map((j) => j.id === jogadorAId ? jogadorB : j) };
        }
        if (t.id === timeBId) {
          return { ...t, id: gerarId(), vitorias: 0, vitoriasSeguidas: 0, jogadores: t.jogadores.map((j) => j.id === jogadorBId ? jogadorA : j) };
        }
        return t;
      };
      const newState = {
        timeEmQuadra1: atualizarTime(s.timeEmQuadra1),
        timeEmQuadra2: atualizarTime(s.timeEmQuadra2),
        fila: s.fila.map((t) => atualizarTime(t) as Time),
        eventos: [
          ...s.eventos,
          evento(`🔄 Troca entre times: ${jogadorA.nome} (Time ${timeA.numero}) ↔ ${jogadorB.nome} (Time ${timeB.numero})`),
        ],
      };
      salvar(newState);
      return newState;
    });
  },

  moverJogadorParaFila: (timeId, jogadorId) => {
    set((s) => {
      const jogador = s.jogadores.find((j) => j.id === jogadorId);
      if (!jogador) return s;
      const removerDoTime = (t: Time | null): Time | null => {
        if (!t || t.id !== timeId) return t;
        return { ...t, id: gerarId(), vitorias: 0, vitoriasSeguidas: 0, congelado: false, jogadores: t.jogadores.filter((j) => j.id !== jogadorId) };
      };
      const timeAvulso: Time = { id: gerarId(), numero: s.fila.length + 3, jogadores: [jogador], vitorias: 0, vitoriasSeguidas: 0, congelado: false };
      const newState = {
        timeEmQuadra1: removerDoTime(s.timeEmQuadra1),
        timeEmQuadra2: removerDoTime(s.timeEmQuadra2),
        fila: [...s.fila.map((t) => removerDoTime(t) as Time), timeAvulso],
        eventos: [...s.eventos, evento(`📋 ${jogador.nome} foi para o fim da fila`)],
      };
      salvar(newState);
      return newState;
    });
  },

  moverJogadorParaFilaComSubstituto: (timeId, jogadorId) => {
    set((s) => {
      const filaSemCongelado = s.fila.filter(t => !t.congelado);
      const filaCongelado = s.fila.filter(t => t.congelado);
      const terceiroTime = filaSemCongelado[0];
      if (!terceiroTime || terceiroTime.jogadores.length === 0) return s;
      const substituto = terceiroTime.jogadores[0];
      const jogadorSai = s.jogadores.find(j => j.id === jogadorId);
      if (!jogadorSai) return s;
      const timeAlvo = [s.timeEmQuadra1, s.timeEmQuadra2].find((t) => t?.id === timeId);
      const atualizarTime = (t: Time | null): Time | null => {
        if (!t || t.id !== timeId) return t;
        return { ...t, id: gerarId(), vitorias: 0, vitoriasSeguidas: 0, congelado: false, jogadores: t.jogadores.map((j) => j.id === jogadorId ? substituto : j) };
      };
      const todosJogadores: Jogador[] = [];
      filaSemCongelado.forEach(t => { t.jogadores.forEach(j => { if (j.id !== substituto.id) todosJogadores.push(j); }); });
      todosJogadores.push(jogadorSai);
      const novaFila: Time[] = [];
      for (let i = 0; i < filaSemCongelado.length; i++) {
        const grupo = todosJogadores.slice(i * s.jogadoresPorTime, (i + 1) * s.jogadoresPorTime);
        if (grupo.length > 0) novaFila.push({ ...filaSemCongelado[i], jogadores: grupo });
      }
      const sobras = todosJogadores.slice(filaSemCongelado.length * s.jogadoresPorTime);
      if (sobras.length > 0) {
        const proximoNumero = Math.max(...novaFila.map(t => t.numero), s.timeEmQuadra1?.numero || 0, s.timeEmQuadra2?.numero || 0) + 1;
        novaFila.push({ id: gerarId(), numero: proximoNumero, jogadores: sobras, vitorias: 0, vitoriasSeguidas: 0, congelado: false });
      }
      const filaFinal = [...filaCongelado, ...novaFila];
      const destino = timeAlvo ? `no Time ${timeAlvo.numero}` : 'no time';
      const newState = {
        timeEmQuadra1: atualizarTime(s.timeEmQuadra1),
        timeEmQuadra2: atualizarTime(s.timeEmQuadra2),
        fila: filaFinal,
        eventos: [...s.eventos, evento(`📋 ${jogadorSai.nome} foi para o fim da fila e ${substituto.nome} entrou ${destino}`)],
      };
      salvar(newState);
      return newState;
    });
  },

  encerrarPelada: () => {
    const newState = {
      peladaIniciada: false,
      jogadoresPorTime: 4,
      regras: REGRAS_PADRAO,
      fila: [] as Time[],
      timeEmQuadra1: null,
      timeEmQuadra2: null,
      jogadores: [] as Jogador[],
      rankingJogadores: [] as RankingJogador[],
      rankingTimes: [] as RankingTime[],
      historicoSnapshots: [],
      eventos: [] as Evento[],
      senhaAdmin: null,
    };
    salvar(newState);
    set(newState);
  },
}));