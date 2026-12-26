# Atlas Lotérica

PWA em React + Vite, 100% no navegador (sem backend), que mostra os últimos 10
resultados oficiais da Caixa e gera **5 jogos por modalidade** para Mega-Sena,
Lotofácil e Mega da Virada.

## Rodar

```bash
npm install
npm run dev          # desenvolvimento
npm run build        # build de produção (dist/)
npm run preview      # serve o build em http://localhost:4173
npm test             # testes de estatística, geração e snapshot
npm run data:update  # atualiza src/data/snapshot.json pela API oficial
```

## Dados oficiais

- Fonte: API pública de Loterias da Caixa
  (`https://servicebus2.caixa.gov.br/portaldeloterias/api`), que libera CORS.
- `src/data/snapshot.json` guarda a última base conferida (10 resultados de cada
  modalidade, próximo concurso, data, prêmio estimado, ganhadores).
- Ao abrir, o app confere o concurso mais recente de Mega-Sena e Lotofácil e só
  busca o histórico completo se houver sorteio novo. Em falha de rede, usa o
  snapshot embutido/`localStorage` e avisa na tela.
- Mega da Virada usa os concursos especiais de virada de ano; a atualização ao
  vivo detecta a edição mais recente. Para bases antigas, rode `npm run data:update`.

## Estatística dos jogos

- Peso de cada dezena: frequência nos 10 sorteios + recência + bônus para
  dezenas ausentes.
- Sorteio ponderado sem reposição; depois descarta combinações fora da faixa de
  ímpares e de soma de cada modalidade (e evita jogos repetidos).
- Mega-Sena e Mega da Virada: 6 dezenas, 2 a 4 ímpares, soma 110–310.
- Lotofácil: 15 dezenas, 7 a 8 ímpares, soma 165–225.
- Isso não aumenta a probabilidade de acerto: cada sorteio é independente.

## Preços e links (conferidos em 26/12/2026)

- Mega-Sena: aposta mínima de 6 dezenas, R$ 6,00.
- Lotofácil: aposta mínima de 15 dezenas, R$ 3,50.
- Mega da Virada: aposta mínima de 6 dezenas, R$ 6,00.
- Onde apostar online: Loterias Online Caixa, nas rotas oficiais
  `#/mega-sena`, `#/lotofacil` e `#/mega-sena/especial`.

Projeto independente, sem vínculo com a Caixa Econômica Federal. 18+. Jogue com
responsabilidade.
