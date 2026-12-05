# ERA: Evolution — Ciclo 19 · Laboratório visual e prova de engine

Protótipo roguelike isométrico, dez eras completas em Phaser 3.90, JavaScript e Vite, com **Gameplay 2.0 no Cretáceo**.

## Novidades: Laboratório Visual

Sem mudar as mecânicas da campanha original, o menu agora tem **LABORATÓRIO VISUAL · COMPARAR ESTILOS**. No Cretáceo experimental:

- **V:** alterna durante a mesma partida entre arte atual e pixelização experimental.
- **F4:** exibe diagnóstico de FPS, criaturas, projéteis e acertos.
- **WASD / setas:** mover; **Espaço:** esquiva; **F:** habilidade ativa; **Q/E:** arma; **ESC:** pausa.
- A alternativa pixel usa os mesmos 56 quadros de arte com resolução reduzida e ampliação sem suavização, além de filtro opcional no WebGL. **Não é uma spritesheet final de pixel art manual.**

### Links para navegador

- Jogo: https://nikolascaldeira.github.io/era-evolution/
- Comparação em jogo: https://nikolascaldeira.github.io/era-evolution/?laboratorioVisual=1
- Painel estático dos sprites reais: https://nikolascaldeira.github.io/era-evolution/laboratorio-arte.html
- Começar pixelizado: https://nikolascaldeira.github.io/era-evolution/?laboratorioVisual=1&estilo=pixel
- Gameplay 2.0 anterior: https://nikolascaldeira.github.io/era-evolution/?testeCiclo18=1

## Prova técnica Godot

`experiments/godot-isometric-poc/` contém um projeto **independente** com movimento, projeção isométrica, obstáculos e disparo automático. É código experimental, não a migração do ERA: Evolution. O Godot não estava instalado para executar/medir o projeto neste ambiente.

A análise e o protocolo de FPS/arte estão em [docs/RELATORIO-CICLO19.md](docs/RELATORIO-CICLO19.md).

## Desenvolvimento Phaser

```bash
npm install
npm test
npm run dev
npm run build
```

`npm run export:web` gera um HTML independente (`JOGAR-ERA-Evolution-Ciclo19.html`) que carrega Phaser por CDN, requerendo internet. O GitHub Actions faz testes e compilação a cada push em `main` e publica `dist/` no GitHub Pages.

## Próxima etapa

Validar a direção visual **durante o gameplay**, decidir se vale produzir sprites pixel art originais ou refinar o estilo atual e, em seguida, implementar checkpoint entre eras e três dificuldades.
