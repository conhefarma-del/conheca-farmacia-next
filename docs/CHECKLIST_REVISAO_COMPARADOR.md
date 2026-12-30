# Lista de verificações — revisão do comparador de medicamentos

Data: 2026-12-30 · Complementa `docs/PLANO_FONTES_DADOS_COMPARADOR.md`

Esta lista serve de guia para os revisores e fixa a cadência de revisão.

## 0. Papéis

- **Curador:** farmacêutico que redige níveis, notas (PT e EN) e fontes.
- **Revisor:** farmacêutico diferente que verifica e aprova.
- **Administrador:** gere utilizadores e permissões; não valida conteúdo clínico.
- Nas **infeções graves** (bacteriemia, meningite, endocardite, sépsis, pneumonia grave) o revisor tem de ser diferente do curador.
- Se só houver uma pessoa disponível, essas células ficam `em_revisao` e não são publicadas até existir revisor.

## 1. Checklist do curador (antes de enviar para revisão)

**Alvo**
- [ ] O alvo está no grupo correto: Gram-positivos / Gram-negativos / Anaeróbios / Atípicos, ou Fases / Comorbilidades / Situações especiais.
- [ ] Nome por extenso e nota curta quando ajude (ex.: MSSA — sensível à meticilina).

**Fármaco**
- [ ] DCI correta, sem marca; IDs externos ligados quando existam (RxCUI, UNII, DIN, EMA).
- [ ] Classe, via e linha de tratamento conferidas com a fonte.

**Nível**
- [ ] É um dos 4 níveis (Recomendado, Ativo, Variável, Ineficaz) e segue a hierarquia: norma nacional → EUCAST (versão do ano) → guideline internacional → rótulo.
- [ ] «Sensível in vitro» não foi confundido com «Recomendado». Se depende do antibiograma, usar «Variável» e explicar na nota.
- [ ] Uso off-label está assinalado na nota.

**Nota**
- [ ] Escrita em PT **e** em EN, com o mesmo sentido.
- [ ] Curta (1–2 frases) e sem texto copiado da fonte.
- [ ] Não tem afirmações sem fonte.

**Fonte**
- [ ] Tipo, nome, URL/ID e data preenchidos.
- [ ] O link abre e aponta para o texto certo.
- [ ] Snapshot guardado.
- [ ] Jurisdição indicada (Angola / UE / EUA / Canadá / Índia).
- [ ] Fonte paga (Sanford, UpToDate, EMC comercial): só link, sem texto copiado.

**Estado**
- [ ] Célula enviada para `em_revisao` com data e autor.

## 2. Checklist do revisor (segunda verificação)

- [ ] Abriu a fonte indicada e confirma o nível (não confia só na nota).
- [ ] Nível e nota não se contradizem.
- [ ] PT e EN dizem o mesmo.
- [ ] Sem texto copiado de fonte licenciada.
- [ ] Fonte escolhida é a mais forte para a DCI (RCM UE/EUA/Canadá ou RCM ARMED/Portugal quando exista).
- [ ] Infeção grave: classificação e nota de segurança revistas por pessoa diferente do curador.
- [ ] Aprova (`publicado`) ou devolve com motivo escrito (guardado na fila de revisão).
- [ ] Nunca aprova célula que redigiu.

## 3. Checklist de publicação da página

- [ ] Secção «Fontes e referências» lista todas as fontes usadas, com links.
- [ ] Bloco «Fonte» em cada célula mostra nome, data e link.
- [ ] Aviso fixo: ferramenta de estudo, não substitui a RCM nem a decisão clínica.
- [ ] Link «comunicar erro» ativo.
- [ ] Data da última revisão visível.
- [ ] Só células `publicado` aparecem ao público.
- [ ] Não mostrar «Disponível em Angola» (decisão fechada).

## 4. Cadência de revisão (decidida)

| O quê | Quem | Quando | Ação |
|---|---|---|---|
| Mudanças nos rótulos (DailyMed/openFDA), Health Canada DPD e EMA | Sistema (cron) | Semanal | Marca `revisao_pendente` nas células desse fármaco. Nunca altera níveis |
| Fila de pendências + novas guidelines (PubMed) + atualização da lista de Angola | Curador | Mensal (1.ª semana) | Resolve pendências e propõe células novas |
| Células pendentes e propostas | Revisor | Mensal (após o curador) | Publica ou devolve com motivo |
| Revisão clínica completa de cada célula | Curador + revisor | 12 meses após a última revisão | Reassina ou atualiza; nova data de revisão |
| Auditoria por amostragem (10% das células) | Revisor ou terceiro | Trimestral | Registo de resultados e correções |
| Revisão imediata (fora de ciclo) | Curador + revisor | Em 7 dias | Quando: fonte muda, guideline nova relevante, erro reportado, alerta ARMED/INFARMED/EMA ou retirada de mercado |

Regra: nenhuma célula publicada fica mais de 12 meses sem revisão. Aos 12 meses o sistema marca-a `revisao_pendente` e mostra a data limite no admin.

## 5. Registos mínimos

- Cada célula: revisor, data de revisão, próxima revisão (data + 12 meses), estado.
- Cada devolução: motivo escrito.
- Cada auditoria trimestral: amostra, revisor, resultado, ações decididas.
