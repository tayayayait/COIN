import WebSocket from 'ws';

const args = new Map();
for (const arg of process.argv.slice(2)) {
  const [key, value] = arg.split('=');
  if (key && value) args.set(key.replace(/^--/, ''), value);
}

const url = args.get('url') ?? 'ws://localhost:4010';
const connections = Number(args.get('connections') ?? 50);
const durationSec = Number(args.get('duration') ?? 30);
const symbol = (args.get('symbol') ?? 'BTCUSDT').toUpperCase();

let connected = 0;
let messages = 0;
let errors = 0;

const sockets = [];

const payload = JSON.stringify({
  type: 'subscribe',
  channels: [
    { name: 'ticker', symbol },
    { name: 'orderbook', symbol },
    { name: 'trade', symbol },
    { name: 'candle', symbol, interval: '1m' },
  ],
});

for (let i = 0; i < connections; i += 1) {
  const ws = new WebSocket(url);
  ws.on('open', () => {
    connected += 1;
    ws.send(payload);
  });
  ws.on('message', () => {
    messages += 1;
  });
  ws.on('error', () => {
    errors += 1;
  });
  sockets.push(ws);
}

const interval = setInterval(() => {
  const active = sockets.filter((s) => s.readyState === WebSocket.OPEN).length;
  console.log(
    JSON.stringify({
      ts: new Date().toISOString(),
      connected,
      active,
      messages,
      errors,
    }),
  );
}, 1000);

setTimeout(() => {
  clearInterval(interval);
  sockets.forEach((s) => s.close());
  console.log('load test finished');
  process.exit(0);
}, durationSec * 1000);
