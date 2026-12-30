// The same parts as ES modules, for use from a bundler or another page:
//   import { Gfx, Nav, World, CarSim, Life, Fauna, Sound, Hazards, Rules, Cams } from "./modules.js";
// The game itself loads the files as plain scripts, because browsers refuse ES modules on a page opened straight from a folder (file://).
// Every file is self-contained and hands out exactly one object, so both ways give the same thing. THREE is passed in by the caller.
import "./core/world.js"; import "./core/junctions.js"; import "./core/car.js"; import "./vehicles/car-lite.js"; import "./vehicles/bike-lite.js"; import "./vehicles/heavy.js"; import "../assets/life/traffic.js"; import "./vehicles/real.js"; import "./vehicles/carmodel.js"; import "./vehicles/truckmodel.js"; import "./vehicles/garage.js"; import "./graphics/graphics.js"; import "./graphics/textures.js"; import "./core/nav.js"; import "./ui/mapui.js"; import "./life/temper.js"; import "./life/animals.js"; import "./life/life.js"; import "./play/hazards.js"; import "./play/rules.js"; import "./play/work.js"; import "./graphics/camera.js"; import "./graphics/effects.js"; import "./audio/sound.js"; import "./ui/menu.js";
const { World, Junctions, CarSim, Garage, Gfx, Tex, Nav, MapUI, Temper, Fauna, Life, Hazards, Rules, Work, Cams, Sound, Menu, buildEffects, buildCar, buildTruck, liteCar, heavyCar } = window;
export const { SpatialHash, Clock } = World;
export { World, Junctions, CarSim, Garage, Gfx, Tex, Nav, MapUI, Temper, Fauna, Life, Hazards, Rules, Work, Cams, Sound, Menu, buildEffects, buildCar, buildTruck, liteCar, heavyCar };
