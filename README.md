# M — Gestor de Compromissos & Evolução

Aplicação PWA mobile-first para organizar compromissos pessoais, executar sessões focadas e acompanhar progresso real.

## Desenvolvimento
```bash
npm install
npm run dev
```

## Verificações
```bash
npm run typecheck
npm test
npm run build
```

## Armazenamento e privacidade
Os dados são guardados localmente no dispositivo: localStorage como cópia síncrona e IndexedDB como espelho de recuperação. Não existe sincronização entre dispositivos nem conta remota nesta versão. Exporta backups JSON regularmente e guarda-os fora do dispositivo.

## Documentação
Consulta [sobre o projeto.md](./sobre%20o%20projeto.md) para arquitetura, regras de negócio, limitações e histórico técnico.
