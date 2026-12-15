import {Vector, Matrix} from "./modules/math.mjs";
import {Star, Surface, Block, Scene, Camera, createImageTexture} from "./modules/scene.mjs";

const info = document.getElementById("info");

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
canvas.height = 250;
var propX = window.innerWidth / window.innerHeight;
canvas.width = Math.round(canvas.height * propX);
let imageData = ctx.createImageData(canvas.width,canvas.height);
window.addEventListener("resize",(e) => {
    propX = window.innerWidth / window.innerHeight;
    canvas.width = Math.round(canvas.height * propX);
    imageData = ctx.createImageData(canvas.width,canvas.height);
});
let scene = new Scene();

let camera = new Camera(scene,1,25);

let time = performance.now();
let deltaTime = 0;
for(let i = 0; i < 1500; i++)
   scene.elements.add(new Star());
let block = new Block(new Vector(0,0,2),new Vector(5,5,5));
let funnySurface = new Surface(new Vector(0,10,2),new Vector(1,1),new Vector(1,0,0),new Vector(0,0,1),new Vector(0,-1,0),createImageTexture("ape"));
scene.elements.add(block);
scene.elements.add(funnySurface);

scene.elements.add(new Surface(new Vector(-3,-3,-1),new Vector(6,6),new Vector(1,0,0),new Vector(0,1,0), new Vector(0,0,1),undefined,(element)=>{
    element.size.scale(1+deltaTime);
    element.position.X*=1+deltaTime;
    element.position.Y*=1+deltaTime;
    element.update();
}));

var keys = {};

addEventListener("blur",(e)=>{
    keys = {};
})

addEventListener('keydown', (e) => {
    keys[e.key.toLocaleLowerCase()] = true;
});

addEventListener('keyup', (e) => {
    keys[e.key.toLocaleLowerCase()] = false;
});

let sensitivity = 2;
let mSpeed = 1;
function checkKeys() {
    camera.rotationVelocity.assign(0,0);
    camera.velocity.assign(0,0,0);
    if(keys.arrowright) camera.rotationVelocity.X+=1;
    if(keys.arrowleft) camera.rotationVelocity.X-=1;
    if(keys.arrowup) camera.rotationVelocity.Y+=1;
    if(keys.arrowdown) camera.rotationVelocity.Y-=1;
    if(keys.w) camera.velocity.add(camera.N);
    if(keys.s) camera.velocity.subtract(camera.N);
    if(keys.d) camera.velocity.add(camera.X);
    if(keys.a) camera.velocity.subtract(camera.X);
    if(keys.e) camera.velocity.subtract(camera.Y);
    if(keys.c) camera.velocity.add(camera.Y);
    if(keys.i) camera.screenDistance*=1+deltaTime;
    if(keys.o) camera.screenDistance*=1-deltaTime;
    if(keys.r) camera.screenDistance=1;
    if(keys.shift) mSpeed = 20, sensitivity = 4; else mSpeed = 5, sensitivity = 3;
    camera.velocity.scale(mSpeed/(camera.velocity.magnitude||1));
    camera.rotationVelocity.scale(sensitivity/(camera.rotationVelocity.magnitude||1));
}

function compare(fn,fn2,times) {
    let t1=0,t2=0,time = performance.now();
    for(let i = 0; i < times; i++) {
        fn();
    }
    console.log("fn ",t1=performance.now()-time);
    time = performance.now();
    for(let i = 0; i < times; i++) {
        fn2();
    }
    console.log("fn2",t2=performance.now()-time);
    console.log(t1>t2?"fn2":"fn");
}

function game() {
    imageData.data.fill(0);
    deltaTime = (-time+(time=performance.now()))*0.001;
    funnySurface.X.assign(Math.cos(time*0.002),0,Math.sin(time*0.002));
    funnySurface.Y.assign(-Math.sin(time*0.002),0,Math.cos(time*0.002));
    funnySurface.update();
    checkKeys();
    info.innerHTML = "FPS: "+Math.round(1/deltaTime)+"<br>X: "+camera.position.X+"<br>Y: "+camera.position.Y+"<br>Z: "+camera.position.Z;
    camera.update(deltaTime);
    camera.shoot(imageData);
    ctx.putImageData(imageData,0,0);
    requestAnimationFrame(game);
}
requestAnimationFrame(game);