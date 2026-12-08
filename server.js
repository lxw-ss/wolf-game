// Cloudflare Worker 专用的 WebSocket 联机后端
export default {
  async fetch(request, env) {
    // 检查是否是 WebSocket 升级请求
    const upgradeHeader = request.headers.get('Upgrade');
    if (upgradeHeader !== 'websocket') {
      return new Response('请通过 WebSocket 连接', { status: 426 });
    }

    // 建立 WebSocket 连接对
    const [client, server] = Object.values(new WebSocketPair());
    server.accept();

    // 全局游戏状态（这里简化处理，所有连接共享同一个状态）
    // 在真实商业游戏中，这里会用 Durable Objects 来做房间隔离
    let gameState = { day: 1, phase: 'night', step: 'wolf', deadTonight: [] };

    // 发送初始状态给刚连上的玩家
    server.send(JSON.stringify({ action: 'sync', state: gameState }));

    // 接收玩家的消息
    server.addEventListener('message', event => {
      try {
        const data = JSON.parse(event.data);
        
        // 简单的逻辑模拟
        if (data.action === 'kill') {
          gameState.deadTonight = [data.target];
          gameState.step = 'seer';
        } else if (data.action === 'check') {
          gameState.step = 'witch';
        } else if (data.action === 'save' || data.action === 'skip') {
          gameState.phase = 'day';
        } else if (data.action === 'vote') {
          gameState.day++;
          gameState.phase = 'night';
          gameState.step = 'wolf';
          gameState.deadTonight = [];
        }

        // 把最新状态广播给当前连接
        server.send(JSON.stringify({ action: 'sync', state: gameState }));
      } catch (e) {
        console.error(e);
      }
    });

    return new Response(null, { status: 101, webSocket: client });
  }
};
