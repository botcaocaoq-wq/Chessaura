import{bestMove}from'./go.js';
onmessage=e=>postMessage(bestMove(e.data.state,e.data.ms));
