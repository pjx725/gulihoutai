import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import storageUtils from './utils/storageUtils';
import memoryUtils from './utils/memoryUtils';

// 从local中读取user, 保存到内存中
const user = storageUtils.getUser();
memoryUtils.user = user;

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <App />
);

