export default {
  async fetch(request, env) {
    const upgradeHeader = request.headers.get('Upgrade');
    if (upgradeHeader !== 'websocket') {
      return new Response('请通过 WebSocket 连接', { status: 426 });
    }

    const [client, server] = Object.values(new WebSocketPair());
    server.accept();

    // 完整游戏状态（加入了存活名单和查验结果）
    let gameState = { 
      day: 1, 
      phase: 'night', 
      step: 'wolf', 
      deadTonight: [],
      alivePlayers: [1, 2, 3, 4, 5, 6], // 存活名单
      wolfTarget: null,
      seerResult: '',           // 预言家查验结果反馈
      witchHasAntidote: true, 
      witchHasPoison: true,   
      witchSaved: false,      
      poisonTarget: null      
    };

    server.send(JSON.stringify({ action: 'sync', state: gameState }));

    server.addEventListener('message', event => {
      try {
        const data = JSON.parse(event.data);
        
        // 1. 狼人刀人
        if (data.action === 'kill') {
          gameState.wolfTarget = data.target;
          gameState.deadTonight = [data.target];
          gameState.step = 'seer';
        } 
        // 2. 预言家验人
        else if (data.action === 'check') {
          // 核心逻辑：查验结果直接写进状态里返回
          if (data.target === 1 || data.target === 2) {
            gameState.seerResult = `你查验了 ${data.target} 号，Ta 是【狼人】🔪`;
          } else {
            gameState.seerResult = `你查验了 ${data.target} 号，Ta 是【好人】🛡️`;
          }
          gameState.step = 'witch';
        } 
        // 3. 女巫救人
        else if (data.action === 'save') {
          if (gameState.witchHasAntidote) {
            gameState.witchSaved = true;
            gameState.witchHasAntidote = false; 
            gameState.phase = 'day';
            gameState.step = 'vote';
          }
        } 
        // 4. 女巫毒人
        else if (data.action === 'poison') {
          if (gameState.witchHasPoison) {
            gameState.poisonTarget = data.target;
            gameState.witchHasPoison = false; 
            gameState.phase = 'day';
            gameState.step = 'vote';
          }
        }
        // 5. 女巫跳过
        else if (data.action === 'skip') {
          gameState.phase = 'day';
          gameState.step = 'vote';
        } 
        // 6. 白天投票
        else if (data.action === 'vote') {
          // 结算死亡：如果没有被救，狼刀的人死；如果有毒药，毒的人死
          let newAlive = [...gameState.alivePlayers];
          
          if (!gameState.witchSaved && gameState.wolfTarget !== null) {
            newAlive = newAlive.filter(id => id !== gameState.wolfTarget);
          }
          if (gameState.poisonTarget !== null) {
            newAlive = newAlive.filter(id => id !== gameState.poisonTarget);
          }
          // 投票放逐的人
          newAlive = newAlive.filter(id => id !== data.target);
          
          gameState.alivePlayers = newAlive;

          // 进入下一夜
          gameState.day++;
          gameState.phase = 'night';
          gameState.step = 'wolf';
          gameState.deadTonight = [];
          gameState.wolfTarget = null;
          gameState.poisonTarget = null;
          gameState.witchSaved = false;
          gameState.seerResult = '';
        }

        // 广播最新状态
        server.send(JSON.stringify({ action: 'sync', state: gameState }));
      } catch (e) {
        console.error("解析错误", e);
      }
    });

    return new Response(null, { status: 101, webSocket: client });
  }
};
