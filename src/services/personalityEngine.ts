import { Activity, AppSettings, Category, PersonalityTone } from '../types/m';
import { buildRecoveryPlan, computeBookMetrics, computeStreakState } from './consistencyEngine';

export interface ContextualMessage {
  text: string;
  tag: 'recovery' | 'broken' | 'pace' | 'focus' | 'done' | 'transition' | 'empty';
  severity: 'neutral' | 'info' | 'warning' | 'danger' | 'success';
}

export function getPersonalityLabel(tone: PersonalityTone): string {
  switch (tone) {
    case 'acid':
      return 'Ácido & Direto';
    case 'stoic':
      return 'Firme & Estoico';
    case 'socratic':
      return 'Reflexivo & Socrático';
    case 'silent':
      return 'Silencioso (Apenas Dados)';
  }
}

export function getHomeContextualMessage(
  priorityActivity: Activity | undefined,
  priorityCategory: Category | undefined,
  allActiveActivities: Activity[],
  settings: AppSettings,
  todayKey: string
): ContextualMessage | null {
  if (settings.personalityTone === 'silent') return null;

  const tone = settings.personalityTone;

  if (!priorityActivity) {
    if (tone === 'acid') {
      return {
        text: 'O tempo passa quer construas algo ou não. Sem compromisso ativo, estás apenas a improvisar.',
        tag: 'empty',
        severity: 'info',
      };
    }
    if (tone === 'stoic') {
      return {
        text: 'A disciplina começa com uma escolha concreta. Define um compromisso real e executa o primeiro bloco.',
        tag: 'empty',
        severity: 'info',
      };
    }
    return {
      text: 'O que merece a tua atenção real nesta fase? Escolhe um compromisso mensurável e começa hoje.',
      tag: 'empty',
      severity: 'info',
    };
  }

  const plan = buildRecoveryPlan(priorityActivity, priorityCategory, todayKey, settings.reminderWindowDays);
  const book = priorityCategory?.kind === 'books' ? computeBookMetrics(priorityActivity, todayKey) : null;

  // Count missed days across active commitments for broader context
  const totalUnrecoveredOrBroken = allActiveActivities.reduce((acc, act) => {
    const st = computeStreakState(act, todayKey);
    return acc + (st.needsRecoveryToday ? 1 : 0) + (st.streakBrokenRecently ? 2 : 0);
  }, 0);

  // 1. Broken streak (2 consecutive misses)
  if (plan.state === 'broken_yesterday') {
    if (tone === 'acid') {
      return {
        text: 'Dois dias seguidos sem execução. A sequência quebrou — se continuares assim, vais acabar pobre de disciplina e de resultados.',
        tag: 'broken',
        severity: 'danger',
      };
    }
    if (tone === 'stoic') {
      return {
        text: 'Duas falhas consecutivas quebraram a sequência. O histórico permanece; o contador reinicia hoje com uma sessão real.',
        tag: 'broken',
        severity: 'danger',
      };
    }
    return {
      text: 'A sequência quebrou após dois dias sem ação. Que ajuste concreto vais fazer hoje para não repetir o padrão?',
      tag: 'broken',
      severity: 'danger',
    };
  }

  // 2. Single missed day needing recovery today
  if (plan.state === 'needs_recovery') {
    if (tone === 'acid') {
      return {
        text: 'Um erro não se justifica. Perdeste um dia. Agora precisas recuperar.',
        tag: 'recovery',
        severity: 'warning',
      };
    }
    if (tone === 'stoic') {
      return {
        text: 'Perdeste o dia de ontem. Hoje tens uma janela de recuperação realista para manter a sequência viva.',
        tag: 'recovery',
        severity: 'warning',
      };
    }
    return {
      text: 'Ontem ficou por cumprir. Que ação realista consegues executar hoje para recuperar sem te sobrecarregar?',
      tag: 'recovery',
      severity: 'warning',
    };
  }

  // 3. Book behind expected reading schedule
  if (book && book.pagesBehindSchedule >= 8 && plan.state !== 'fulfilled_today' && plan.state !== 'recovered_today') {
    const targetPage = Math.max(book.currentPage + 5, Math.round(book.expectedPageByToday / 10) * 10);
    if (tone === 'acid') {
      return {
        text: `Já estarias na página ${targetPage} se tivesses lido nos últimos dias. Ainda podes recuperar o ritmo hoje.`,
        tag: 'pace',
        severity: 'warning',
      };
    }
    if (tone === 'stoic') {
      return {
        text: `Estás ${book.pagesBehindSchedule} páginas atrás do ritmo previsto. Uma sessão focada hoje reduz a diferença.`,
        tag: 'pace',
        severity: 'info',
      };
    }
    return {
      text: `Planeaste estar perto da página ${targetPage}, mas estás na ${book.currentPage}. O plano diário continua realista?`,
      tag: 'pace',
      severity: 'info',
    };
  }

  // 4. Multiple active commitments slipping
  if (totalUnrecoveredOrBroken >= 2) {
    if (tone === 'acid') {
      return {
        text: 'Tens compromissos atrasados em mais de uma categoria. Se continuares a adiar, vais acabar pobre em execução.',
        tag: 'pace',
        severity: 'warning',
      };
    }
    return {
      text: 'Mais do que uma categoria exige atenção hoje. Foca no que é importante e começa pela prioridade.',
      tag: 'focus',
      severity: 'warning',
    };
  }

  // 5. Already fulfilled or recovered today
  if (plan.state === 'recovered_today') {
    if (tone === 'acid') {
      return {
        text: `Dia recuperado. Não foi perfeito, mas evitaste quebrar a sequência (${plan.currentStreak}d). Amanhã cumpre à primeira.`,
        tag: 'done',
        severity: 'success',
      };
    }
    return {
      text: `Dia recuperado com sucesso. A sequência mantém-se em ${plan.currentStreak} ${plan.currentStreak === 1 ? 'dia' : 'dias'}.`,
      tag: 'done',
      severity: 'success',
    };
  }

  if (plan.state === 'fulfilled_today') {
    if (tone === 'acid') {
      return {
        text:
          plan.currentStreak >= 5
            ? `${plan.currentStreak} dias seguidos a executar. Bom ritmo — agora não estragues amanhã.`
            : 'Sessão de hoje concluída. Disciplina real é repetir isto amanhã sem desculpas.',
        tag: 'done',
        severity: 'success',
      };
    }
    if (tone === 'stoic') {
      return {
        text: `Compromisso cumprido hoje. Sequência atual: ${plan.currentStreak} ${plan.currentStreak === 1 ? 'dia' : 'dias'}.`,
        tag: 'done',
        severity: 'success',
      };
    }
    return {
      text: 'Executaste o que prometeste hoje. O que funcionou melhor nesta sessão?',
      tag: 'done',
      severity: 'success',
    };
  }

  // 6. Final 3 or 7 days transition prompt
  if (plan.isInFinalWindow && !priorityActivity.queuedNext) {
    const noun = priorityCategory?.kind === 'books' ? 'próximo livro' : 'próxima atividade';
    if (tone === 'acid') {
      return {
        text: `Estás na reta final (${Math.max(0, plan.daysRemaining)}d). Define já o ${noun} para não criares um intervalo vazio por preguiça.`,
        tag: 'transition',
        severity: 'info',
      };
    }
    return {
      text: `Faltam ${Math.max(0, plan.daysRemaining)} dias para terminar. Planeia ${noun === 'próximo livro' ? 'o próximo livro' : 'a próxima atividade'} para manter continuidade.`,
      tag: 'transition',
      severity: 'info',
    };
  }

  // 7. Default daily focus prompt
  if (tone === 'acid') {
    return {
      text: 'Foca no que é importante. Sem hora marcada e sem pausas: quando estiveres pronto, carrega em Começar.',
      tag: 'focus',
      severity: 'neutral',
    };
  }
  if (tone === 'stoic') {
    return {
      text: 'Foca no que é importante. O plano define a direção; o botão Começar transforma intenção em tempo real.',
      tag: 'focus',
      severity: 'neutral',
    };
  }
  return {
    text: 'Qual é o resultado concreto que queres registar ao terminar a sessão de hoje?',
    tag: 'focus',
    severity: 'neutral',
  };
}
