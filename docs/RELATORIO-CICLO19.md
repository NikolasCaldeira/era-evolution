# ERA: Evolution — Ciclo 19
## Avaliação tecnológica e direção artística (prova de conceito)

**Estado:** laboratório visual integrado e testes unitários concluídos. Não se trata de uma migração de engine nem de arte final.

### 1. Hipótese e escopo

O Gameplay 2.0 do Cretáceo foi validado. Para comparar arte sem alterar o combate, o Ciclo 19 mantém as mesmas coordenadas de mundo, personagens, armas, colisões, IA, cenário e progressão no mesmo teste. Pressionar **V** alterna entre a arte vetorial/procedural atual e uma **simulação pixelizada**. O estilo alternativo usa versões menores dos 56 quadros de sprites originais (aumentados sem interpolação), com pixelização pós-processada do cenário e do HUD em WebGL. Em Canvas, somente os sprites usam a pixelização, por segurança.

A simulação **não equivale a uma pixel art desenhada manualmente**. É útil para validar escala, legibilidade, composição e sensação visual antes de contratar ou produzir a arte final.

### 2. Como acessar

- Campanha estável: `https://nikolascaldeira.github.io/era-evolution/`
- Laboratório em jogo: `https://nikolascaldeira.github.io/era-evolution/?laboratorioVisual=1`
- Amostra visual estática: `https://nikolascaldeira.github.io/era-evolution/laboratorio-arte.html`
- Laboratório iniciando com pixelização: `?laboratorioVisual=1&estilo=pixel`
- Inicie no menu e pressione **V** durante a partida para trocar sem reiniciar.
- Pressione **F4** para ver FPS e quantidade de criaturas/projéteis; **F** usa a habilidade do Gameplay 2.0.

Os comandos principais são os mesmos em ambos os estilos. O laboratório está restrito ao Cretáceo; mudar de era não migra o estilo para a campanha inteira.

### 3. Tecnologia: Phaser 3 versus Godot 4

| Critério | Phaser (projeto atual) | Godot (prova técnica) |
|---|---|---|
| Reutilização do trabalho | Alta: dez eras prontas, com 164 testes anteriores | Baixa: portar cenas, IA, UI, projeção, transições e dados |
| Autoria de tilemap e cenas | Programática, ferramentas externas opcionais | TileMapLayer, nós/cenas visuais e TileSet isométrico nativos |
| Web para testes | GitHub Pages já configurado | Exportação web própria a configurar e validar |
| Desktop | Empacotamento externo (Electron/Tauri etc.) | Exportação desktop integrada à engine |
| Licenciamento | Phaser grátis para uso comercial, verificar dependências e recursos | Godot MIT, com avisos de licença aplicáveis |
| FPS | Já temos F4 no navegador, faltam medições controladas | Nenhum benchmark válido realizado neste ambiente |
| Escopo do protótipo | 10 eras, chefes, progressão, combate | Prova independente de projeção, entrada, câmera e tiro |

**Importante:** o projeto mínimo em `experiments/godot-isometric-poc` foi escrito em GDScript e revisado como código, mas não executado com a Godot nesta sessão (engine indisponível). É inadequado afirmar que uma das engines tem melhor FPS antes de testar os dois programas sob condições equivalentes.

**Recomendação provisória:** manter Phaser como base estável. Avaliar Godot como alternativa somente se o protótipo demonstrar ganho mensurável de produtividade, qualidade visual ou desempenho que justifique reconstruir os sistemas existentes.

### 4. Protocolo de comparação visual e desempenho

Para não confundirmos arte e carga do jogo, realizar quatro testes com a mesma resolução e navegador, após recarregar e com o FPS estabilizado:

1. No Cretáceo (lab), usar visual original por 60 segundos, anotar FPS mínimo/mediano aproximado no F4, legibilidade de personagem, criaturas e disparos.
2. Pressionar **V** sem reiniciar, manter a mesma região e registrar os mesmos dados por 60 segundos.
3. Repetir com aproximadamente 40 eliminações e o mesmo armamento. Alternar **V** novamente; observar legibilidade do HUD e a percepção das áreas perigosas.
4. Comparar nas resoluções 1280 × 720 e 1600 × 900. Se usar Canvas em vez de WebGL, registrar esse detalhe.

Usar escalas de 1–5 para **personagem**, **inimigos**, **projéteis**, **cenário**, **HUD**, **impressão comercial** e **fluidez**. O FPS não pode ser inferido do estilo artístico por si só. Pixelização pós-processada pode inclusive custar mais processamento.

### 5. Riscos e decisões pendentes

- Textos e HUD recebem pixelização em WebGL. Na arte final, o HUD deve permanecer nítido.
- A pixelização automática não corrige proporções e animações: pixel art comercial precisará ser redesenhada por quadros e aprovada em movimento.
- A versão Phaser ainda possui `GameScene.js` grande e alguma lógica acoplada; uma modularização gradual reduzirá riscos de regressão.
- Antes de decidir pela Godot, executar o projeto de prova técnica no editor Godot 4.x e comparar com o mesmo segmento em Phaser. Não prometer uma migração automática.
- Não há metas numéricas de FPS definidas pelo usuário, tampouco hardware de referência validado. Propor um perfil mínimo antes da fase comercial.

### 6. Próxima decisão (após teste do laboratório)

Se a pixelização for preferida, criar **uma verdadeira sprite sheet pixel art original** para protagonista e três espécies do Cretáceo, com 8 direções e animações, em vez de somente filtros.
Se o visual atual for preferido, refinar as silhuetas e animações vetoriais, mantendo o estilo isométrico.
Com a direção visual definida, desenvolver o sistema de expedição com salvamento em checkpoints de era e três dificuldades (Ciclo 20), sem alterar o modo piloto até receber a decisão visual.

### Referências de documentação

- Phaser 3.90 Post FX Pixelate: https://docs.phaser.io/phaser/concepts/fx
- Phaser CanvasTexture e refresh: https://docs.phaser.io/api-documentation/3.90.0/class/textures-canvastexture
- Godot TileSets: https://docs.godotengine.org/en/stable/tutorials/2d/using_tilesets.html
- Godot MIT: https://godotengine.org/license/
