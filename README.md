# Portfólio de Lucas
    bun install
    bun run dev        # http://localhost:5173
    bun run build && bun run preview
## Onde editar
- Contatos: `src/data/config.ts`
- Projetos, links e textos: `src/data/projects.ts`
- Imagens: `public/img/` (falta a do Pronto-Socorro; adicione em `images`)
- Vídeo de abertura: `public/intro.mp4` (MP4 H.264). Sem ele, roda uma abertura 2D. Ela aparece uma vez por sessão.
- Domínio: `VITE_SITE_URL` no `.env` (gera canonical, sitemap e robots)
## Vercel
Importe o repositório; `vercel.json` já define o build. Depois adicione o domínio em Settings > Domains.
A Vercel atende bem este site estático. Se o vídeo gerar muito tráfego, compare com o Cloudflare Pages.
