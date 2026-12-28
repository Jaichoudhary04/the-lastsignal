import {Game} from './game.js';
const progress=(n,text)=>{document.querySelector('#load-progress').style.width=n+'%';document.querySelector('#load-text').textContent=text;};
try {
  progress(35,'Constructing the city');
  await new Promise(resolve=>requestAnimationFrame(resolve));
  const game=new Game(document.querySelector('#view'));
  progress(90,'Preparing field systems');
  await new Promise(resolve=>requestAnimationFrame(resolve));
  progress(100,'Ready');
  document.querySelector('#loading').hidden=true;
} catch(error) {
  console.error(error);
  document.querySelector('#load-text').textContent='Unable to start WebGL. Enable hardware acceleration and reload.';
  document.querySelector('#load-progress').style.width='100%';
}

