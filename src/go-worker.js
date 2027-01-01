import{bestMove}from'./go.js';
onmessage=e=>postMessage(bestMove(e.data,3500));
