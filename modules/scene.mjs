import {Vector,Matrix} from "./math.mjs";
export {Star, Dot, Surface, Block, Scene, Camera, createImageTexture};

var screenCoordinate = Vector.zero(2);
var O = Vector.zero(3);
var ON = 0;

class Star {
    position; brightnesss;
    constructor() {
        this.position = new Vector(Math.random()-0.5,Math.random()-0.5,Math.random()-0.5);
        this.brightnesss = 255*(0.8661-this.position.magnitude); //255*(Math.ceil(10000*(0.5*3**0.5))/10000 - this.position.magnitude)
    }
    draw(camera) {
        ON = this.position.dot(camera.N);
        if(ON>0) {
            camera.matrix.transformVector(this.position,screenCoordinate).scale(camera.screenCoordinateScalar/ON).add(camera.middle);
            if(screenCoordinate.X>=0&&screenCoordinate.X<camera.wScalar && screenCoordinate.Y>=0&&screenCoordinate.Y<camera.hScalar) {
                let index = camera.wScalar*(screenCoordinate.Y|0)+(screenCoordinate.X|0);
                if(!isFinite(camera.depthBuffer.data[index])) {
                    index *= 4;
                    camera.imageData[index] = 255;
                    camera.imageData[index+1] = 255;
                    camera.imageData[index+2] = 255;
                    camera.imageData[index+3] = this.brightnesss;
                }
            }
        }
    }
}

class Dot {
    position; r;g;b;
    constructor(position=Vector.zero(3),r,g,b) {
        this.position = position;
        this.r = r;
        this.g = g;
        this.b = b;
    }
    draw(camera) {
        ON = O.assignVector(this.position).subtract(camera.position).dot(camera.N);
        if(ON>0) {            
            camera.matrix.transformVector(O,screenCoordinate).scale(camera.screenCoordinateScalar/ON).add(camera.middle);
            if(screenCoordinate.X>=0&&screenCoordinate.X<camera.wScalar && screenCoordinate.Y>=0&&screenCoordinate.Y<camera.hScalar) {
                let index = camera.wScalar*(screenCoordinate.Y|0)+(screenCoordinate.X|0);
                let distance = O.selfDot;
                if(distance<camera.depthBuffer.data[index]) {
                    camera.depthBuffer.data[index] = distance;
                    index *= 4;
                    camera.imageData[index] = this.r;
                    camera.imageData[index+1] = this.g;
                    camera.imageData[index+2] = this.b;
                    camera.imageData[index+3] = 255*(camera.light/Math.sqrt(distance));
                }
            }
        }
    }
}

function funnyTransform(xy) {
    xy.assign(
        xy.X+0.25*Math.sin(xy.Y*10+time*0.2)+0.25,
        xy.Y+0.25*Math.sin(xy.X*10+time*0.2)+0.25
    );
}


let canvas = document.getElementById("hiddenCanvas");
let ctx = canvas.getContext("2d");

let tx=0,ty=0,tindex=0;
function createImageTexture(id,transform) {
    let image = document.getElementById(id);
    let width = image.width;
    let height = image.height;
    canvas.width = width;
    canvas.height = height;
    ctx.drawImage(image,0,0);
    let data = ctx.getImageData(0,0,width,height).data;
    return transform?(xy,rgb) => {
        transform(xy);
        tx = (xy.X-(xy.X|0))*width|0;
        ty = (xy.Y-(xy.Y|0))*height|0;
        tindex = 4*(ty*width+tx);
        rgb[0] = data[tindex];
        rgb[1] = data[tindex+1];
        rgb[2] = data[tindex+2];
    }:(xy,rgb) => { //undvika onödig funktion kallelse (jag hatar duplicerad kod)
        tx = (xy.X-(xy.X|0))*width|0;
        ty = (xy.Y-(xy.Y|0))*height|0;
        tindex = 4*(ty*width+tx);
        rgb[0] = data[tindex];
        rgb[1] = data[tindex+1];
        rgb[2] = data[tindex+2];
    }
}

let meatBallTexture = createImageTexture("meatball");
let droydTexture = createImageTexture("droyd");
let funnyTexture = createImageTexture("droyd",funnyTransform);
function whiteTexture(xy,rgb) {
    rgb[0] = 255;
    rgb[1] = 255;
    rgb[2] = 255;
}

let K = Vector.zero(2),
    A = Vector.zero(2),
    Oy = Vector.zero(3),
    V = Vector.zero(3),
    factorise = Vector.zero(3),
    D = new Matrix(2,3),
    ay = 0,
    a1 = Vector.zero(2), a2 = Vector.zero(2), a3 = Vector.zero(2),
    b1 = Vector.zero(2), b2 = Vector.zero(2), b3 = Vector.zero(2), b4 = Vector.zero(2),
    xx0 = 0, xy0 = 0, xx1 = 0, xy1 = 0,
    yx = 0, rangeX = [], minX, maxX,
    index = 0,
    rgb = new Uint8ClampedArray(3),
    sX = Vector.zero(3), sY = Vector.zero(3),
    yf = 0, distance = 0, f = 0.0001, nf = -f, ayM = new Matrix(2,3),
    vk = Vector.zero(2), vm = Vector.zero(2), k = 0, m = 0;


function bound(x,min,max) {
    return x<min?min:x>max?max:x;
}

class Surface {
    position; size; X; N; Y; texture; matrix=new Matrix(2,3); #fsize=Vector.zero(2); colisionContender = {element:this,time};
    collidable; ontouch;
    constructor(position=Vector.zero(3),size=new Vector(1,1),X=Vector.unit.X(3),Y=Vector.unit.Z(3),N=Vector.unit.Y(3),texture=funnyTexture,ontouch=(element)=>null,collidable=true) {
        this.position = position;
        this.size = size;
        this.X = X;
        this.N = N;
        this.Y = Y;
        this.collidable = collidable;
        this.ontouch = ontouch;
        this.update();
        this.texture = texture;
    }
    update() {
        this.matrix.assignRows(...this.X,...this.Y);
        this.#fsize.assignVector(this.size);
        this.#fsize.X += f;
        this.#fsize.Y += f;
    }
    draw(camera) {
        Oy.assignVector(camera.position).subtract(this.position);
        sX.assignVector(this.X).scale(this.size.X).subtract(Oy); //-Oy innebär ytans koordinat relativ till kamerans
        sY.assignVector(this.Y).scale(this.size.Y).subtract(Oy);
        this.matrix.transformVector(Oy,K);
        ay = this.N.dot(Oy);
        ayM.assignMatrix(this.matrix).scale(ay);
        A.assignVector(K).divide(-ay);
        D.assignRows(...this.N.calc.scale(A.X),...this.N.calc.scale(A.Y)).add(this.matrix);
        D.transformVector(camera.X,a1);
        D.transformVector(camera.Y,a2);
        D.transformVector(camera.sN,a3);
        b1.assign(a2.X,a3.X).divide(-a1.X);
        b2.assign(a2.Y,a3.Y).divide(-a1.Y);
        A.assignVector(K).subtract(this.size).divide(-ay);
        D.assignRows(...this.N.calc.scale(A.X),...this.N.calc.scale(A.Y)).add(this.matrix);
        D.transformVector(camera.X,a1);
        D.transformVector(camera.Y,a2);
        D.transformVector(camera.sN,a3);
        b3.assign(a2.X,a3.X).divide(-a1.X);
        b4.assign(a2.Y,a3.Y).divide(-a1.Y);
        for(let y = 0, ys = -0.5; y < camera.hScalar; y++, ys += camera.sUnit) {
            rangeX = [];
            factorise.assignVector(camera.Y).scale(ys).add(camera.sN);
            calc: {
                V.assignVector(camera.X).scale(camera.xStart).add(factorise);
                this.matrix.transformVector(V,A).scale(-ay/V.dot(this.N)).add(K);
                if(A.X>nf&&A.X<=this.#fsize.X && A.Y>nf&&A.Y<=this.#fsize.Y && V.assignVector(this.X).scale(A.X).add(this.Y.calc.scale(A.Y)).subtract(Oy).dot(camera.N)>=0)
                    rangeX.push(camera.xStart);
                V.assignVector(camera.X).scale(camera.xEnd).add(factorise);
                this.matrix.transformVector(V,A).scale(-ay/V.dot(this.N)).add(K);
                if(A.X>nf&&A.X<=this.#fsize.X && A.Y>nf&&A.Y<=this.#fsize.Y && V.assignVector(this.X).scale(A.X).add(this.Y.calc.scale(A.Y)).subtract(Oy).dot(camera.N)>=0)
                    rangeX.push(camera.xEnd);
                if(rangeX.length==2) break calc;
                xx0 = ys*b1.X+b1.Y;
                V.assignVector(camera.X).scale(xx0).add(factorise);
                yx = K.Y-ay*V.dot(this.Y)/V.dot(this.N);
                if(yx>=nf&&yx<=this.#fsize.Y && V.assignVector(this.Y).scale(yx).subtract(Oy).dot(camera.N)>=0)
                    rangeX.push(xx0);
                xy0 = ys*b2.X+b2.Y;
                V.assignVector(camera.X).scale(xy0).add(factorise);
                yx = K.X-ay*V.dot(this.X)/V.dot(this.N);
                if(yx>=nf&&yx<=this.#fsize.X && V.assignVector(this.X).scale(yx).subtract(Oy).dot(camera.N)>=0)
                    rangeX.push(xy0);
                xx1 = ys*b3.X+b3.Y;
                V.assignVector(camera.X).scale(xx1).add(factorise);
                yx = K.Y-ay*V.dot(this.Y)/V.dot(this.N);
                if(yx>=nf&&yx<=this.#fsize.Y && V.assignVector(this.Y).scale(yx).add(sX).dot(camera.N)>=0)
                    rangeX.push(xx1);
                xy1 = ys*b4.X+b4.Y;
                V.assignVector(camera.X).scale(xy1).add(factorise);
                yx = K.X-ay*V.dot(this.X)/V.dot(this.N);
                if(yx>=nf&&yx<=this.#fsize.X && V.assignVector(this.X).scale(yx).add(sY).dot(camera.N)>=0)
                    rangeX.push(xy1);
            }
            if(rangeX.length>=2) {
                minX = bound(Math.min(...rangeX),camera.xStart,camera.xEnd);
                maxX = bound(Math.max(...rangeX),camera.xStart,camera.xEnd);
                yf = camera.wScalar*y;
                ayM.transformVector(camera.X,vk);
                ayM.transformVector(factorise,vm);
                k = -camera.X.dot(this.N);
                m = -factorise.dot(this.N);
                for(let xs = minX, x = xs*camera.hScalar+camera.middle.X|0; xs < maxX; xs += camera.sUnit, x++) {
                    A.assignVector(vk).scale(xs).add(vm).divide(k*xs+m).add(K);
                    index = yf+x;
                    if((distance=V.assignVector(this.X).scale(A.X).add(this.Y.calc.scale(A.Y)).subtract(Oy).selfDot)<camera.depthBuffer.data[index]) {
                        camera.depthBuffer.data[index] = distance;
                        index *= 4;
                        this.texture(A,rgb);
                        camera.imageData[index]=rgb[0];
                        camera.imageData[index+1]=rgb[1];
                        camera.imageData[index+2]=rgb[2];
                        camera.imageData[index+3]=Math.floor(255*camera.light/Math.sqrt(distance));
                    }
                }
            }
        }
    }
    checkColision(camera) {
        let NvDot = this.N.dot(camera.velocity);
        if(NvDot<0) {
            let t = this.N.dot(this.position.calc.subtract(camera.position))/NvDot;
            if(t>=0 && t<=camera.deltaTime) {
                this.matrix.transformVector(V.assignVector(camera.velocity).scale(t).add(camera.position).subtract(this.position),A);
                if(A.X>=0&&A.X<=this.#fsize.X && A.Y>=0&&A.Y<=this.#fsize.Y) {
                    this.colisionContender.time = t;
                    return this.colisionContender;
                }
            }
        }
        return false;
    }
}

var time = 0;

let Bcolision = {};
class Block {
    position; size; rotation; surfaces;
    constructor(position=Vector.zero(3),size=new Vector(2,4,1),rotation=Vector.zero(3)) {
        this.position = position;
        this.size = size;
        this.rotation = rotation;
        this.surfaces=[ //bra att OOP abstraktar bort dessa detaljer, OOP abstraktar bort detaljer även här!
            new Surface(new Vector(-0.5*this.size.X,0.5*this.size.Y,0.5*this.size.Z).add(this.position),new Vector(this.size.X,this.size.Y),new Vector(1,0,0),new Vector(0,-1,0),new Vector(0,0,1),meatBallTexture), //0 0 1
            new Surface(new Vector(-0.5*this.size.X,0.5*this.size.Y,-0.5*this.size.Z).add(this.position),new Vector(this.size.X,this.size.Y),new Vector(1,0,0),new Vector(0,-1,0),new Vector(0,0,-1),meatBallTexture), //0 0 -1
            new Surface(new Vector(-0.5*this.size.X,0.5*this.size.Y,0.5*this.size.Z).add(this.position),new Vector(this.size.X,this.size.Z),new Vector(1,0,0),new Vector(0,0,-1),new Vector(0,1,0),meatBallTexture), //0 1 0
            new Surface(new Vector(-0.5*this.size.X,-0.5*this.size.Y,0.5*this.size.Z).add(this.position),new Vector(this.size.X,this.size.Z),new Vector(1,0,0),new Vector(0,0,-1),new Vector(0,-1,0),meatBallTexture), //0 -1 0
            new Surface(new Vector(0.5*this.size.X,-0.5*this.size.Y,0.5*this.size.Z).add(this.position),new Vector(this.size.Y,this.size.Z),new Vector(0,1,0),new Vector(0,0,-1),new Vector(1,0,0),meatBallTexture), //1 0 0
            new Surface(new Vector(-0.5*this.size.X,-0.5*this.size.Y,0.5*this.size.Z).add(this.position),new Vector(this.size.Y,this.size.Z),new Vector(0,1,0),new Vector(0,0,-1),new Vector(-1,0,0),meatBallTexture)  //-1 0 0
        ];
    }
    draw(camera) {
        this.surfaces.forEach(surface=>surface.draw(camera));
    }
    checkColision(camera) {
        Bcolision.time = Infinity;
        this.surfaces.forEach(surface=>(contenderColision=surface.checkColision(camera))&&contenderColision.time<Bcolision.time&&(Bcolision=contenderColision));
        if(isFinite(Bcolision.time)) return Bcolision;
        return false;
    }
}

class Scene {
    elements;
    constructor() {
        this.elements = new Set();
    }
}

class depthBuffer {
    width;height;data;
    constructor(width,height) {
        this.width = width;
        this.height = height;
        this.data = new Float32Array(width*height).fill(Infinity);
    }
    reset() {
        this.data.fill(Infinity);
    }
}


let colision = {}, contenderColision;
class Camera {
    maxYrotation=Math.PI*0.5;
    imageData; depthBuffer; middle; hScalar; wScalar; scene; position; velocity; rotation; rotationVelocity; deltaTime; screenCoordinateScalar; screenDistance; X; N; Y; sN; light; xStart; xEnd; sUnit; matrix = new Matrix(2,3);
    constructor(scene=new Scene(),screenDistance=1,light=100,position=Vector.zero(3),rotation=Vector.zero(2)) {
        this.middle = Vector.zero(2);
        this.scene = scene;
        this.position = position;
        this.velocity = Vector.zero(3);
        this.rotation = rotation;
        this.rotationVelocity = Vector.zero(2);
        this.screenDistance = screenDistance;
        this.X = Vector.zero(3);
        this.N = Vector.zero(3);
        this.Y = Vector.zero(3);
        this.sN = Vector.zero(3);
        this.light = light;
        this.depthBuffer = new depthBuffer(0,0);
        this.update(0);
    }
    update(deltaTime) {
        this.deltaTime = deltaTime;
        this.rotation.add(this.rotationVelocity.calc.scale(deltaTime));
        this.rotation.X %= Math.PI*2;
        if(this.rotation.Y>this.maxYrotation)
            this.rotation.Y=this.maxYrotation;
        else if(this.rotation.Y<-this.maxYrotation)
            this.rotation.Y=-this.maxYrotation;
        let cz = Math.cos(this.rotation.X), sz = Math.sin(this.rotation.X), cx = Math.cos(this.rotation.Y), sx = Math.sin(this.rotation.Y);
        this.X.assign(cz,-sz,0);
        this.N.assign(cx*sz,cx*cz,sx);
        this.Y.assign(sx*sz,sx*cz,-cx);
        this.sN.assignVector(this.N).scale(this.screenDistance);
        this.matrix.assignRows(...this.X,...this.Y);
        colision.time = Infinity;
        this.scene.elements.forEach(element=>element.checkColision&&(contenderColision=element.checkColision(this))&&contenderColision.time<colision.time&&(colision=contenderColision));
        if(isFinite(colision.time)) {
            colision.element.ontouch(colision.element);
            if(colision.element.collidable) {
                this.position.add(this.velocity.calc.scale(colision.time));
                let xx = colision.element.X.dot(this.velocity),
                    yy = colision.element.Y.dot(this.velocity),
                    ny = colision.element.N.dot(this.velocity);
                this.velocity.assignVector(colision.element.X).scale(xx).add(colision.element.Y.calc.scale(yy)).subtract(colision.element.N.calc.scale(ny));
                this.update(deltaTime-colision.time); //ERROR TOO MUCH RECURSION
                return;
            }
        }
        this.position.add(this.velocity.calc.scale(deltaTime));
    }
    shoot(imageData=new ImageData(0,0)) {
        time = performance.now()*0.01;
        if(imageData.width!=this.depthBuffer.width||imageData.height!=this.depthBuffer.height)
            this.depthBuffer = new depthBuffer(imageData.width,imageData.height);
        this.middle.assign(imageData.width>>1,imageData.height>>1);
        this.hScalar = imageData.height;
        this.wScalar = imageData.width;
        this.sUnit = 1/this.hScalar;
        this.xStart = -this.middle.X*this.sUnit;
        this.xEnd = -this.xStart;
        this.yStart = -this.middle.Y*this.sUnit;
        this.screenCoordinateScalar = this.hScalar*this.screenDistance;
        this.imageData = imageData.data;
        this.scene.elements.forEach(element=>element.draw&&element.draw(this));
        this.depthBuffer.reset();
    }
}