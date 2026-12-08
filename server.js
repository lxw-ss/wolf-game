const WebSocket = require('ws');

// Render 会动态分配端口，所以必须这么写
const port = process.env.PORT || 8080;
const wss = new WebSocket.Server({ port: port });

let gameState = { day: 1, phase: 'night', step: 'wolf', deadTonight: [] };

wss.on('connection', function connection(ws) {
    console.log("有玩家连上了！");
    // 玩家连上时，把当前游戏状态发给他
    ws.send(JSON.stringify({ action: 'sync', state: gameState }));

    ws.on('message', function incoming(message) {
        const data = JSON.parse(message);
        console.log("收到操作：", data);
        
        // 这里老师做了一个非常简单的逻辑模拟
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

        // 把最新的状态广播给所有连接的玩家
        wss.clients.forEach(function each(client) {
            if (client.readyState === WebSocket.OPEN) {
                client.send(JSON.stringify({ action: 'sync', state: gameState }));
            }
        });
    });
});
console.log("🚀 联机服务器已启动，监听端口: " + port);