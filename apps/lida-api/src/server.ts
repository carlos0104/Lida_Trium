import 'dotenv/config';

const { criarApp } = await import('./app.ts');
const { processarFila } = await import('./base/fila.ts');

const porta = Number(process.env.PORT || 3334);
criarApp().listen(porta, '127.0.0.1', () => console.log(`lida-api em http://127.0.0.1:${porta}`));
setInterval(() => void processarFila().catch((e) => console.error('fila', e?.name)), 2000);
