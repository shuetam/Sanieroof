import React from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls";
import '../../App.css';
import './Area.css';
import './table.css';

class BasicViewer extends React.Component {
    constructor(props) {
        super(props);
        this.containerRef = React.createRef();
        this.animationId = null;


        this.state = {
            mode: "3D", // "3D" albo "2D"
        };



    }

    componentDidMount() {
        console.log("BasicViewer mounted");
        //THREE.Object3D.DefaultUp = new THREE.Vector3(0, 0, 1);
        //THREE.Object3D.defaultUp.set(0, 0, 1);
        const container = this.containerRef.current;
        const width = container.clientWidth;
        const height = container.clientHeight;
        console.log("container size:", width, height);
        //THREE.Object3D.defaultUp.set(0, 0, 1);
        this.width = width;
        this.height = height;

        // ===== SCENA GŁÓWNA =====
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0xeeeeee);

        // KAMERA GŁÓWNA
        this.camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 1000);

        // tu ustawiamy Z jako "up"
  this.camera.up.set(0, 0, 1);

// ustawiamy kamerę tak, aby X był w prawo, Y w głąb ekranu
this.camera.position.set(5, -5, 5);

// patrzymy w środek sceny
this.camera.lookAt(0, 0, 0);


        //this.camera.rotateY(-Math.PI / 2);


        // RENDERER
        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setSize(width, height);
        this.renderer.autoClear = false;
        container.appendChild(this.renderer.domElement);

        // ŚWIATŁO
        const light = new THREE.DirectionalLight(0xffffff, 1);
        light.position.set(5, 10, 15);
        this.scene.add(light);

        const amb = new THREE.AmbientLight(0xffffff, 0.4);
        this.scene.add(amb);

        // KOSTKA testowa
        const geometry = new THREE.BoxGeometry(1, 1, 2);
        const material = new THREE.MeshStandardMaterial({ color: 0x0077ff });
        this.cube = new THREE.Mesh(geometry, material);
        //this.scene.add(this.cube);

        // KONTROLKI KAMERY
        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = false;
        this.controls.mouseButtons = {
            //RIGHT: THREE.MOUSE.PAN,
            MIDDLE: THREE.MOUSE.ROTATE,
            //RIGHT: THREE.MOUSE.ROTATE
        };

        this.controls.target.set(0, 0, 0);
        this.controls.update();

        this.controls.enableZoom = false;
        this.raycaster = new THREE.Raycaster();

        // nasłuch kółka myszy
        this.renderer.domElement.addEventListener(
            "wheel",
            this.onMouseWheelZoomToCursor,
            { passive: false }
        );

        this.renderer.domElement.addEventListener(
            "mousedown",
            this.onMouseDownRotatePivot
        );

        // =========================
        //  MINI GLOBALNY UKŁAD XYZ
        // =========================

        // osobna scena na osie – zostawiamy bez background, żeby korzystała z tego co już jest narysowane
        this.axesScene = new THREE.Scene();
        this.axesScene.background = null;// new THREE.Color('rgba(165, 35, 35, 0.81)');

        // kamera do osi
        this.axesCamera = new THREE.PerspectiveCamera(50, 1, 0.1, 10);
        this.axesCamera.up.set(0, 0, 1);
        this.axesCamera.position.set(2, -2, 2);
        this.axesCamera.lookAt(0, 0, 0);



        const axesLight = new THREE.AmbientLight(0xffffff, 1);
        this.axesScene.add(axesLight);

        // grupa z osią X, Y, Z
        const axesGizmo = new THREE.Group();

        // helper do tekstu (X/Y/Z) jako sprite
        const createAxisLabel = (char, color) => {
            const size = 64;
            const canvas = document.createElement("canvas");
            canvas.width = size;
            canvas.height = size;
            const ctx = canvas.getContext("2d");

            ctx.clearRect(0, 0, size, size);
            ctx.font = "bold 42px Arial";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillStyle = color;
            ctx.fillText(char, size / 2, size / 2);

            const texture = new THREE.CanvasTexture(canvas);
            texture.minFilter = THREE.LinearFilter;
            texture.magFilter = THREE.LinearFilter;
            const material = new THREE.SpriteMaterial({
                map: texture,
                transparent: true
            });
            const sprite = new THREE.Sprite(material);
            sprite.scale.set(0.4, 0.4, 0.4); // wielkość literki
            return sprite;
        };

        // helper do tworzenia pojedynczej osi: walec + stożek + literka
        const createAxis = (dir, color, labelChar) => {
            const axisGroup = new THREE.Group();
            const length = 1.0;
            const shaftRadius = 0.04;
            const headRadius = 0.08;
            const headLength = 0.25;

            // trzonek (walec) – domyślnie wzdłuż Y
            const shaftGeo = new THREE.CylinderGeometry(
                shaftRadius,
                shaftRadius,
                length - headLength,
                16
            );
            const shaftMat = new THREE.MeshBasicMaterial({ color });
            const shaft = new THREE.Mesh(shaftGeo, shaftMat);
            shaft.position.y = (length - headLength) / 2;
            axisGroup.add(shaft);

            // grot (stożek)
            const headGeo = new THREE.ConeGeometry(headRadius, headLength, 16);
            const headMat = new THREE.MeshBasicMaterial({ color });
            const head = new THREE.Mesh(headGeo, headMat);
            head.position.y = length - headLength / 2;
            axisGroup.add(head);

            // literka na końcu
            const label = createAxisLabel(labelChar, color);
            label.position.y = length + 0.25;
            axisGroup.add(label);

            // orientacja osi
            switch (dir) {
                case "x":
                    // z Y na X: obrót wokół Z
                    axisGroup.rotation.z = -Math.PI / 2;
                    break;
                case "y":
                    axisGroup.rotation.y = Math.PI / 2;
                    // Y – domyślna, bez zmian
                    break;
                    case "z":
                        // z Y na Z: obrót wokół X
                        axisGroup.rotation.x = Math.PI / 2;
                    break;
                default:
                    break;
            }

            return axisGroup;
        };

        const xAxis = createAxis("x", "#ff0000", "X"); // czerwony
        const yAxis = createAxis("y", "#00aa00", "Y"); // zielony
        const zAxis = createAxis("z", "#0000ff", "Z"); // niebieski

        axesGizmo.add(xAxis);
        axesGizmo.add(yAxis);
        axesGizmo.add(zAxis);

        this.axesScene.add(axesGizmo);




        ///// punkty
        const canvas = document.createElement("canvas");
        canvas.width = 64;
        canvas.height = 64;

        const ctx = canvas.getContext("2d");
        ctx.beginPath();
        ctx.arc(32, 32, 18, 0, Math.PI * 2);
        ctx.fillStyle = "#ff0000";
        ctx.fill();

        const texture = new THREE.CanvasTexture(canvas);
        const materialP = new THREE.SpriteMaterial({
            map: texture,
            transparent: true,
            sizeAttenuation: false
        });



        const canvas1 = document.createElement("canvas");
        canvas1.width = 64;
        canvas1.height = 64;

        const ctx1 = canvas1.getContext("2d");
        ctx1.beginPath();
        ctx1.arc(32, 32, 18, 0, Math.PI * 2);
        ctx1.fillStyle = "#2672ffff";
        ctx1.fill();

        const texture1 = new THREE.CanvasTexture(canvas1);
        const materialP1 = new THREE.SpriteMaterial({
            map: texture1,
            transparent: true,
            sizeAttenuation: false  // 🔥 stała wielkość!
        });


            const canvas2 = document.createElement("canvas");
        canvas2.width = 64;
        canvas2.height = 64;

        const ctx2 = canvas2.getContext("2d");
        ctx2.beginPath();
        ctx2.arc(32, 32, 18, 0, Math.PI * 2);
        ctx2.fillStyle = "#000000ff";
        ctx2.fill();

        const texture2 = new THREE.CanvasTexture(canvas2);
        const materialP2 = new THREE.SpriteMaterial({
            map: texture2,
            transparent: true,
            sizeAttenuation: false  // 🔥 stała wielkość!
        });


        //center
        this.originSprite = new THREE.Sprite(materialP2);
        this.originSprite.scale.set(0.01, 0.01, 0); // wielkość na ekranie (stała)
        this.originSprite.position.set(0, 0, 0);




        //y blue
        this.originSprite1 = new THREE.Sprite(materialP1);
        this.originSprite1.scale.set(0.01, 0.01, 0); // wielkość na ekranie (stała)
        this.originSprite1.position.set(0, 1, 0);



//x red
        this.originSprite2 = new THREE.Sprite(materialP);
        this.originSprite2.scale.set(0.01, 0.01, 0); // wielkość na ekranie (stała)
        this.originSprite2.position.set(1, 0, 0);

        this.scene.add(this.originSprite);
        this.scene.add(this.originSprite1);
          this.scene.add(this.originSprite2);


        this.originSprite3 = new THREE.Sprite(materialP);
        this.originSprite3.scale.set(0.01, 0.01, 0); // wielkość na ekranie (stała)
        this.originSprite3.position.set(1, 1, 0);

        this.scene.add(this.originSprite);
        this.scene.add(this.originSprite1);
        //this.scene.add(this.originSprite2);
        //this.scene.add(this.originSprite3);

        /////
        this.animate();
    }

    componentWillUnmount() {
        cancelAnimationFrame(this.animationId);
        if (this.renderer) {

            this.renderer.domElement.removeEventListener(
                "mousedown",
                this.onMouseDownRotatePivot
            );

            this.renderer.domElement.removeEventListener(
                "wheel",
                this.onMouseWheelZoomToCursor
            );
            this.renderer.dispose();
        }
    }

    setMode3D = () => {
        if (this.state.mode === "3D") return;

        // przywracamy zapamiętany widok 3D
        const v = this.last3DView;
        this.camera.position.copy(v.position);
        this.camera.up.copy(v.up);
        this.controls.target.copy(v.target);

        this.controls.enableRotate = true;
        this.controls.enablePan = true;

        this.controls.update();

        this.setState({ mode: "3D" });
    };

    setMode2D = () => {
        if (this.state.mode === "2D") return;

        //zapamiętujemy aktualny widok 3D, zanim go zmienimy
        this.last3DView = {
            position: this.camera.position.clone(),
            target: this.controls.target.clone(),
            up: this.camera.up.clone(),
        };

        // odległość od targetu, żeby w 2D nie wylecieć w kosmos
        const distance =
            this.camera.position.distanceTo(this.controls.target) || 10;

        // widok z góry na płaszczyznę XY (Z to wysokość)
        this.camera.position.set(0, 0, distance); // patrzymy wzdłuż -Z / +Z
        this.camera.up.set(0, 1, 0);              // góra ekranu = +Y
        this.controls.target.set(0, 0, 0);

        // w 2D nie chcemy rotacji, tylko pan + zoom
        this.controls.enableRotate = false;
        this.controls.enablePan = true;

        this.controls.update();

        this.setState({ mode: "2D" });
    };



    onMouseDownRotatePivot = (event) => {

        if (this.state.mode === "2D") {
            return;
        }
        // 0 = left, 1 = middle, 2 = right
        // tu załóżmy, że ROTATE jest na prawym (2) lub środkowym (1).
        // Jak chcesz tylko na jednym – zawęż ten warunek.
        if (event.button !== 1) {
            return;
        }

        if (!this.camera || !this.controls || !this.renderer) return;

        const rect = this.renderer.domElement.getBoundingClientRect();

        // pozycja kursora w NDC (-1..1)
        const ndc = new THREE.Vector2(
            ((event.clientX - rect.left) / rect.width) * 2 - 1,
            -((event.clientY - rect.top) / rect.height) * 2 + 1
        );

        // ray z kamery przez punkt kursora
        this.raycaster.setFromCamera(ndc, this.camera);

        // płaszczyzna prostopadła do kierunku patrzenia, przechodząca przez aktualny target
        const camDir = this.camera
            .getWorldDirection(new THREE.Vector3())
            .clone()
            .normalize();

        const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(
            camDir,
            this.controls.target
        );

        const hitPoint = new THREE.Vector3();
        this.raycaster.ray.intersectPlane(plane, hitPoint);

        if (!isFinite(hitPoint.x)) return;

        // chcemy, żeby pivot (target) wskoczył w to miejsce,
        // ale bez zmiany orientacji kamery → przesuwamy kamerę i target o ten sam wektor.
        const delta = hitPoint.clone().sub(this.controls.target);

        this.controls.target.add(delta);
        this.camera.position.add(delta);

        this.controls.update();
    };


    onMouseWheelZoomToCursor = (event) => {
        event.preventDefault();

        if (!this.camera || !this.controls || !this.renderer) return;

        const rect = this.renderer.domElement.getBoundingClientRect();

        // pozycja kursora w NDC (-1..1)
        const ndc = new THREE.Vector2(
            ((event.clientX - rect.left) / rect.width) * 2 - 1,
            -((event.clientY - rect.top) / rect.height) * 2 + 1
        );

        // ray z kamery przez punkt kursora
        this.raycaster.setFromCamera(ndc, this.camera);

        // płaszczyzna prostopadła do kierunku patrzenia, przechodząca przez target
        const camDir = this.camera
            .getWorldDirection(new THREE.Vector3())
            .clone()
            .normalize();

        const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(
            camDir,
            this.controls.target
        );

        const hitPoint = new THREE.Vector3();
        this.raycaster.ray.intersectPlane(plane, hitPoint);

        // jakby coś poszło nie tak, nie ruszamy kamery
        if (!isFinite(hitPoint.x)) return;

        // wektor od kamery do punktu pod kursorem
        const vCamToHit = hitPoint.clone().sub(this.camera.position);
        const currentDist = vCamToHit.length();
        if (currentDist === 0) return;

        const dirCamToHit = vCamToHit.clone().normalize();

        // skala zoomu – podkręć jak chcesz
        const zoomScale = event.deltaY < 0 ? 0.9 : 1.1; // scroll w górę = przybliżenie

        const newDist = currentDist * zoomScale;

        // nowa pozycja kamery – bliżej / dalej punktu pod kursorem
        const newCameraPos = hitPoint.clone().sub(dirCamToHit.multiplyScalar(newDist));

        // delta przesunięcia
        const delta = newCameraPos.clone().sub(this.camera.position);

        // PRZESUWAMY kamerę i target O TEN SAM VEKTOR
        this.camera.position.add(delta);
        this.controls.target.add(delta);

        this.controls.update();
    };



    animate = () => {
        this.animationId = requestAnimationFrame(this.animate);

        this.controls.update();

        // --- główna scena ---
        this.renderer.setViewport(0, 0, this.width, this.height);
        this.renderer.setScissorTest(false);

        // czyścimy RAZ na klatkę: kolor + depth
        this.renderer.clear();
        this.renderer.render(this.scene, this.camera);

        // --- mini-układ w lewym dolnym rogu ---
        const size = 100;
        this.renderer.clearDepth();          // czyścimy tylko Z, kolor zostaje
        this.renderer.setScissorTest(true);
        this.renderer.setScissor(10, 10, size, size);
        this.renderer.setViewport(10, 10, size, size);

        const dir = this.camera.position.clone().sub(this.controls.target).normalize();
        this.axesCamera.position.copy(dir.multiplyScalar(3.2));
        this.axesCamera.up.copy(this.camera.up);
        this.axesCamera.lookAt(0, 0, 0);

        this.renderer.render(this.axesScene, this.axesCamera);
        this.renderer.setScissorTest(false);
    };


    render() {
        return (
            <div className="area">
                <div
                    ref={this.containerRef}
                    style={{
                        width: "100%",
                        height: "100%",
                        overflow: "hidden"
                    }}
                />

                {/* przełącznik 3D / 2D nad mini-układem współrzędnych */}
                <div
                    style={{
                        position: "absolute",
                        left: 10,
                        bottom: 10 + 100 + 8, // nad gizmem XYZ (zakładamy 100px gizmo + margines)
                        zIndex: 20,
                        display: "flex",
                        gap: "4px",
                        padding: "4px 6px",
                        borderRadius: "4px",
                        background: "rgba(255, 255, 255, 0.8)",
                        boxShadow: "0 0 4px rgba(0,0,0,0.2)",
                        fontSize: "12px"
                    }}
                >
                    <button
                        onClick={this.setMode3D}
                        style={{
                            padding: "2px 8px",
                            borderRadius: "3px",
                            border:
                                this.state.mode === "3D" ? "1px solid #0077ff" : "1px solid #ccc",
                            background:
                                this.state.mode === "3D" ? "#e6f0ff" : "#f8f8f8",
                            cursor: "pointer"
                        }}
                    >
                        3D
                    </button>
                    <button
                        onClick={this.setMode2D}
                        style={{
                            padding: "2px 8px",
                            borderRadius: "3px",
                            border:
                                this.state.mode === "2D" ? "1px solid #0077ff" : "1px solid #ccc",
                            background:
                                this.state.mode === "2D" ? "#e6f0ff" : "#f8f8f8",
                            cursor: "pointer"
                        }}
                    >
                        2D
                    </button>
                </div>
            </div>
        );

    }
}

export default BasicViewer;
