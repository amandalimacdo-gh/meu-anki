# Meu Anki

Seu próprio app de flashcards com repetição espaçada, para hospedar na Vercel e usar no celular e no PC.

- Baralhos e cards de texto com **frente e verso**
- Estudo com os 4 botões do Anki (**Errei / Difícil / Bom / Fácil**), mostrando o próximo intervalo em cada botão
- Mesmo algoritmo do Anki clássico (SM-2): etapas de aprendizado, facilidade (ease), reaprendizado ao errar, "fuzz", limite de novos por dia, dia que vira às 4h
- Tela de **Erros** (o que você errou hoje, na semana e os mais problemáticos), com "Reforçar" e "Esquecer"
- **Estatísticas**: revisões por dia, retenção, sequência de dias, previsão dos próximos 30 dias
- **Lembrete diário** por notificação (opcional) quando houver cards para revisar
- Desfazer (tecla `Z`), suspender, editar, buscar, importar em lote, backup/restauração em JSON
- Instalável como app (PWA) no celular e no computador
- Atalhos no estudo: `Espaço` mostra a resposta / marca "Bom", `1–4` escolhem o botão, `Z` desfaz

## Como colocar no ar (≈10 minutos)

1. **Suba o código para um repositório no GitHub** (pode ser privado). Dentro desta pasta:
   ```bash
   git init && git add . && git commit -m "meu anki"
   # crie um repositório vazio no GitHub e siga as instruções de "push an existing repository"
   ```
2. Na **Vercel**: *Add New → Project* → importe o repositório → **Deploy** (o primeiro deploy pode falhar por falta de banco; tudo bem).
3. Ainda na Vercel, abra o projeto → aba **Storage** → **Create Database → Neon (Postgres)** → conecte ao projeto.
   Isso cria a variável `DATABASE_URL` sozinha. (As tabelas são criadas automaticamente no primeiro acesso.)
4. Em **Settings → Environment Variables**, adicione:

   | Variável | Valor |
   |---|---|
   | `APP_PASSWORD` | a senha que você vai usar para entrar (use uma forte) |
   | `SESSION_SECRET` | um texto longo e aleatório (ex.: `openssl rand -hex 32`) |
   | `APP_TZ` | `America/Sao_Paulo` (opcional, já é o padrão) |

5. **Redeploy** (Deployments → ⋯ → Redeploy). Abra o endereço, entre com a senha e crie seu primeiro baralho.

### Instalar no celular / PC
- **Android (Chrome):** menu ⋮ → *Instalar app* / *Adicionar à tela inicial*.
- **iPhone (Safari):** Compartilhar → *Adicionar à Tela de Início*.
- **PC (Chrome/Edge):** ícone de instalar na barra de endereço.

## Lembretes por notificação (opcional)

O servidor envia, uma vez por dia, "Você tem X cards para revisar" se houver algo pendente.

1. Gere as chaves: `npx web-push generate-vapid-keys`
2. Na Vercel, adicione:
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY` → chave pública
   - `VAPID_PRIVATE_KEY` → chave privada
   - `VAPID_SUBJECT` → `mailto:seu@email.com`
   - `CRON_SECRET` → texto aleatório (a Vercel o envia sozinha ao chamar o cron)
3. Redeploy, abra **Ajustes → Ativar lembretes** em cada dispositivo.

O horário está em `vercel.json` (`0 11 * * *` = 11:00 UTC = 8h em Brasília). No plano gratuito (Hobby) o cron roda no máximo **uma vez por dia**.
No iPhone, as notificações só funcionam com o app instalado na Tela de Início (iOS 16.4+).

## Trazendo seus cards do Anki

No Anki (computador): *Arquivo → Exportar → Notes in Plain Text (.txt)*, desmarque "incluir HTML", abra o arquivo, copie tudo e cole em **Baralho → Importar em lote**.
O agendamento (intervalos) não é trazido, os cards entram como novos.

## Rodar no seu computador

```bash
npm install
cp .env.example .env.local   # preencha DATABASE_URL e APP_PASSWORD
npm run dev                  # http://localhost:3000
npm test                     # testa o agendador
```

## Limitações (de propósito, para manter simples)

- Só cards de texto simples (frente/verso). Sem imagens, áudio, HTML, cloze ou tags.
- **Precisa de internet** para estudar (os dados ficam no servidor, não no aparelho). Não há modo offline.
- Um único usuário (uma senha). Não use para dados sensíveis de terceiros.
- Etapas de aprendizado são em minutos (menos de 1 dia).
- Use o **Backup** em Ajustes de vez em quando; o plano gratuito do Neon não substitui um backup seu.

## Estrutura

```
lib/scheduler.ts   agendador estilo Anki (funções puras, testadas)
lib/queries.ts     todas as consultas ao banco
lib/db.ts          conexão Neon + criação automática das tabelas
app/               telas e rotas da API (Next.js App Router)
components/        telas interativas (estudo, cards, ajustes)
public/            manifest, ícones e service worker
```
