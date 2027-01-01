# Volta à Ilha no browser

O mesmo motor em C++ da app Android, compilado para WebAssembly, com os menus refeitos em HTML e com jogadores e tempos online.

## Publicar na Cloudflare

A pasta `public/` já vem compilada. Com o Node 22.19 ou mais recente:

    npm install
    npx wrangler login
    npx wrangler deploy

No fim aparece o endereço. O nome do projeto está em `wrangler.jsonc` (`name`). Publicar com o nome de um projeto que já existe na conta **substitui** esse projeto.

Pelo painel da Cloudflare: Workers & Pages, Create application, GitHub, este repositório. Build command vazio, Deploy command `npx wrangler deploy`, nome do projeto igual ao `name`.

Para experimentar no computador: `npx wrangler dev` e abrir http://localhost:8787.

## Jogadores e tempos

- Ilha aberta: até 32 jogadores por sala; quando enche, abre-se outra. Sala privada: `/?sala=nome`.
- Os carros dos outros não batem no teu.
- Os tempos ficam numa base SQLite do Durable Object `Board`: um registo por jogador e etapa, o melhor.
- Conta opcional (utilizador e palavra-passe) para jogar em vários computadores. Com conta, o nome que os outros veem é sempre o utilizador. Vai com ela: tempos, histórico, definições, recordes e progresso. Gráficos, som e comandos são de cada aparelho. Sem conta, o jogador é reconhecido por um código guardado no browser. O nome mostrado é livre e pode repetir-se.
- Nomes reservados: ninguém pode jogar nem criar conta com o nome de uma conta ou de um jogador que já tenha tempos ou etapas guardados. Maiúsculas, acentos, espaços e pontuação não contam como diferença.
- A palavra-passe não sai do browser: segue o resultado de PBKDF2, que o servidor guarda com sal e resumido. Quem a esquecer precisa do código de recuperação que recebeu ao criar a conta; não há email.
- Com ligação, os rivais inventados desaparecem: tabelas, parciais e rali usam só jogadores reais. Sem Internet, voltam para haver com quem competir.
- O fantasma é o do recordista da etapa, o do próprio jogador ou nenhum (Definições, Fantasma). Só se guarda o percurso do recorde.
- O histórico guarda todas as etapas acabadas de cada jogador, com carro, tempo e data. Só o próprio o vê.
- Cada etapa faz-se nos dois sentidos. O inverso tem tempos, fantasma e recordes próprios (chave acabada em `-inv`).
- Etapas dos jogadores: marcam-se no mapa a partida, a chegada e, se for preciso, pontos de passagem (12 no máximo). O jogo escolhe as estradas, de 500 m a 60 km. Ficam visíveis para todos e também se fazem nos dois sentidos, sem trânsito nem repetição.
- Cada etapa da lista tem uma imagem vista de cima; tocar nela abre o mapa grande. No mapa, «Vista real» mostra qualquer ponto do percurso de cima, no próprio jogo.
- Ao criar uma etapa podem pôr-se até 250 obstáculos: chicanes, barreiras, pneus, fardos de palha, setas, público, barracas e bandeirinhas. Em «Obstáculos» escolhe-se o desenho e toca-se no percurso; os da berma ficam virados para a estrada e a seta aponta para o lado da curva. Na «Vista real» põem-se à mão, na estrada ou perto dela, até 160 m do sítio aberto. São sólidos: o carro bate e fica, sem penalização (nas bandeirinhas, só os postes). Os mesmos pontos com outros obstáculos são outra etapa, com tempos próprios.
- Nos dois sítios, «Tamanho» estica ou aumenta o obstáculo e «Rodar de cada vez» diz quantos graus roda cada toque (30 de início, de 1 a 90; fica guardado no aparelho). Na vista real, um clique num obstáculo pega nele e outro larga-o; Q e E rodam, R e F mudam o tamanho, X tira, Z desfaz e 1 a 7 escolhem o tipo.
- Os obstáculos assentam no chão inclinado. Na vista real, a altura e a inclinação leem-se da profundidade da própria cena (`under` em `obst.js`), por isso servem bermas e taludes; no mapa, vêm da estrada. As paredes compridas vão para o motor em troços curtos, cada um à sua altura.
- O Porto Santo está no canto nordeste do mapa, a 3,5 km da Madeira, com relevo Copernicus e estradas, casas, praia e detalhes de rua (árvores, paragens, passadeiras, moinhos, guarda-sóis, muros, parques, lojas) do OpenStreetMap. Vai-se para lá pelo mapa ou escolhendo-o como ponto de partida. No projeto completo, refaz-se com `tools/porto-santo/gerar.sh`.
- «Editar» abre qualquer etapa feita por um jogador (as oficiais não se editam). Quem a fez troca-a pela nova, com tempos a zero; se outros jogadores já tiverem tempos nela, o jogo pergunta se também apaga a antiga. Quem edita a de outro grava uma cópia. No mapa, tocar num obstáculo escolhe-o para mover, rodar, mudar de tamanho ou tirar.
- «Auto gerar barreiras» fecha todas as estradas que saem do percurso (`sealAll` em `obst.js`, até 600) e assinala-as com um sinal de sentido proibido. A estrada que continua antes da partida e depois da meta fica aberta.
- As paredes são do motor: a página manda-as no comando `bars` e ele trata dos choques na física do carro (`wallHit` em `game_src.js`). O comando `heights` devolve as alturas de estrada que o motor corrige nos cruzamentos, para as barreiras assentarem no chão.
- O jogo faz-se todo com um comando: conduzir, menus, mapas, criar etapas e pôr barreiras. Em «Definições», «Comando» muda os botões, a vibração, a resposta da direção e a zona morta; fica guardado em cada aparelho. No Android, o Chrome não marca como «standard» os comandos que não conhece (os das consolas portáteis, por exemplo), por isso `src/comando.js` aceita qualquer um e supõe a ordem normal dos botões.
- Cada jogador cria até 20 etapas por dia e só apaga as suas; com a etapa vão todos os tempos dela, também os dos outros jogadores (o jogo avisa antes quantos são). O administrador apaga qualquer uma: `curl -X DELETE -H "x-chave: A_CHAVE" "https://O_SITE/api/etapas?id=ID"` (os `id` estão em `/api/etapas`).
- O rali completo tem uma tabela própria. O servidor soma os 15 troços que viu acabar, pela ordem.
- O servidor recusa tempos mais curtos do que o relógio dele ou do que a estrada permite. Isto trava a batota simples, não a de quem se dedique a isso.
- Apagar os tempos de um nome: `npx wrangler secret put ADMIN_KEY` uma vez e depois `curl -X DELETE -H "x-chave: A_CHAVE" "https://O_SITE/api/times?nome=Fulano"`.

| Criar uma etapa com obstáculos | Obstáculos à mão na vista real | Assentes numa subida de 32 % |
|---|---|---|
| ![Menu dos obstáculos no mapa](docs/criador-obstaculos.webp) | ![Menu dos obstáculos na vista real](docs/criador-vista-real.webp) | ![Público, pneus e fardos numa estrada inclinada](docs/obstaculos-subida.webp) |

## Mudar e compilar

Este repositório só tem o site. Para recompilar, estes ficheiros têm de estar na pasta `web/` do projeto completo, ao lado de `app/` e `tools/`.

| Ficheiro | O que faz |
|---|---|
| `src/web.cpp` | liga o motor ao browser: ficheiros, texturas, som, eventos |
| `src/main.js` | arranque, ciclo, teclado, comando, voz, fotografias |
| `src/ui.js`, `src/draw.js`, `src/style.css` | menus, mostradores, mapas e polegares |
| `src/comando.js` | comandos de jogo: conduzir, menus, mapas, vibração e botões à escolha |
| `src/obst.js` | obstáculos das etapas: pôr, desenhar na cena do motor e mandar-lhe as paredes |
| `src/pecas.js` | os tipos de obstáculo: tamanhos, formas em 3D, chão que ocupam e desenhos do menu |
| `src/conta.js` | conta, sessão e progresso guardado |
| `src/net.js`, `src/server.js` | jogadores e tempos, no browser e na Cloudflare |
| `pack.py` | junta e comprime os dados, textos (de `Lang.kt`) e letras |

- Só interface ou textos: `./build.sh assets` (Python 3 com `fonttools`, `brotli` e `pillow`).
- Lógica ou C++: `node aot.js` em `tools/gerar`, como na app, e depois `./build.sh` (Emscripten 4).
- Só servidor: `npx wrangler deploy` chega.
