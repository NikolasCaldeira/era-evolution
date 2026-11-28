# ERA: Evolution — Ciclo 18 · Gameplay 2.0 (piloto)

Projeto isométrico em Phaser 3.90 / JavaScript / Vite, com dez eras já jogáveis.

**Importante:** a campanha principal permanece com as regras do Ciclo 17. O Ciclo 18 é uma experiência experimental, disponível no botão **EXPERIMENTAR GAMEPLAY 2.0** do menu ou em `?testeCiclo18=1`. O piloto altera apenas o **Cretáceo** e continua normalmente para o Pleistoceno após o chefe, voltando às regras estáveis.

## O que testar

- **Sub-era I — Floresta Primordial (0–29 eliminações):** jogo básico e nova habilidade ativa.
- **Sub-era II — Território dos Caçadores (30–69):** atiradores anunciam e disparam projéteis azuis, guardiões usam carapaças douradas com períodos de vulnerabilidade. As habilidades especiais quebram a defesa temporária.
- **Sub-era III — Eclipse Vulcânico (70–99):** acrescenta áreas vulcânicas com aviso prévio e dano evitável. O chefe continua a aparecer após 100 eliminações.

A navegação A*, os desbloqueios de armas, os upgrades por fragmentos e a progressão posterior pelas outras nove eras são preservados.

### Controles

| Tecla | Ação |
| --- | --- |
| WASD / setas | Mover |
| Espaço | Esquivar |
| **F** | Ativar habilidade da arma (somente no piloto) |
| Q / E | Alternar arma |
| 1–5 | Seleção direta |
| F3 | Visualizar rotas |
| F4 | Dados de desempenho |
| Esc | Pausar |

Habilidades: Artefato Verde — **Onda de Contenção** (afastamento); Gêmeos de Quartzo — **Salva de Quartzo** (quatro projéteis); Lança Solar — **Perfuração Solar**; Leque Prismático — **Tempestade Prismática** (360°); Orbe de Âmbar — **Explosão de Âmbar**. Cada arma possui recarga e existe uma trava geral curta para evitar alternância abusiva.

### Atalhos de validação

- Campanha original: `/era-evolution/`
- Piloto completo: `/era-evolution/?testeCiclo18=1`
- Segunda sub-era: `/era-evolution/?testeCiclo18=1&testeSubEra=2`
- Terceira sub-era: `/era-evolution/?testeCiclo18=1&testeSubEra=3`

Os dois últimos acessos são atalhos de teste: começam com 30 ou 70 eliminações, respectivamente, e com algumas armas desbloqueadas. Não representam uma partida legítima para rankings.

## Desenvolvimento

```sh
npm install
npm test
npm run build
npm run dev
```

`npm run export:web` gera HTML independente com Phaser carregado por CDN. O GitHub Actions executa testes e build e publica no GitHub Pages.

## Critérios de aceitação

1. Campanha normal continua a iniciar na Era 01 sem habilidades novas.
2. Piloto inicia sem erros e exibe HUD da sub-era e da habilidade F.
3. Transições ocorrem em 30 e 70 eliminações, mantendo chefe em 100.
4. Atiradores possuem aviso e projéteis evitáveis. Escudos possuem janela de vulnerabilidade, sem imunidade permanente.
5. As cinco habilidades especiais produzem efeitos distintos e respeitam a recarga.
6. Obstáculos continuam físicos, tiro e ataques não se tornam teleguiados indevidamente.
7. A partida segue para Era 02 ao derrotar o chefe; regras experimentais não vazam para as demais eras.

**Limites do piloto:** ainda não substitui as três áreas por mapas totalmente independentes, não inclui sprites comerciais definitivos nem muda a campanha principal. A validação final da sensação de jogo depende de testes interativos.
