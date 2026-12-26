'use strict';
importScripts('deduction.js?v=heat10-1');
self.onmessage=({data:{visible,adjacency,totalMines}})=>{
  try{
    const result=solveMines(visible,adjacency,totalMines,75000,180);
    self.postMessage(result?{probabilities:[...result.probabilities],exact:result.exact}:null);
  }catch{self.postMessage(null)}
};
