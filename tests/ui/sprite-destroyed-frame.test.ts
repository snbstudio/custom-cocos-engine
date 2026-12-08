import { SpriteFrame } from "../../cocos/2d";
import { SpriteFrameEvent } from "../../cocos/2d/assets/sprite-frame";
import { Sprite } from "../../cocos/2d/components";
import { Texture2D } from "../../cocos/asset/assets";
import { Node } from "../../cocos/scene-graph/node";
import { CCObject, Scene, director, instantiate } from "../../exports/base";
import { Batcher2D } from "../../cocos/2d/renderer/batcher-2d";

/*
    [CUSTOM ENGINE] A destroyed sprite frame must never stay on a Sprite: its texture is gone, and the next render
    of that Sprite crashes (web) or draws a destroyed GFX texture (native).
*/

function createFrame (): SpriteFrame {
    const frame = new SpriteFrame();
    frame.texture = new Texture2D();
    return frame;
}

function createScene (): Scene {
    const scene = new Scene('sprite-destroyed-frame');
    director.runSceneImmediate(scene);
    return scene;
}

function createSprite (parent: Node | null, name = 'sprite'): Sprite {
    const node = new Node(name);
    const sprite = node.addComponent(Sprite) as Sprite;
    if (parent) {
        node.parent = parent;
    }
    return sprite;
}

function hasDestroyListener (frame: SpriteFrame): boolean {
    return frame.hasEventListener(SpriteFrameEvent.DESTROYED);
}

beforeAll(() => {
    // A sprite builds its render data on activation, and that needs the 2D batcher.
    // @ts-expect-error
    director.root!._batcher = new Batcher2D(director.root!);
});

afterEach(() => {
    CCObject._deferredDestroy();
});

test('a destroyed frame is dropped by every sprite showing it, at once', () => {
    const scene = createScene();
    const frame = createFrame();
    const other = createFrame();
    const first = createSprite(scene, 'first');
    const second = createSprite(scene, 'second');
    const unrelated = createSprite(scene, 'unrelated');

    first.spriteFrame = frame;
    second.spriteFrame = frame;
    unrelated.spriteFrame = other;

    frame.destroy();

    // Synchronously: before the end-of-frame '_destruct' and before anything is rendered.
    expect(first.spriteFrame).toBeNull();
    expect(second.spriteFrame).toBeNull();
    expect(unrelated.spriteFrame).toBe(other);
});

test('a sprite on an inactive node drops the destroyed frame too', () => {
    const scene = createScene();
    const hidden = new Node('hidden');
    hidden.active = false;
    hidden.parent = scene;
    const frame = createFrame();
    const sprite = createSprite(hidden);

    sprite.spriteFrame = frame;
    frame.destroy();

    expect(sprite.spriteFrame).toBeNull();
});

test('a destroyed frame is not taken by the setter', () => {
    const scene = createScene();
    const frame = createFrame();
    const shown = createFrame();
    const sprite = createSprite(scene);

    sprite.spriteFrame = shown;
    frame.destroy();

    // A cached reference applied again (button transition, styler state) takes the sprite off what it showed.
    sprite.spriteFrame = frame;

    expect(sprite.spriteFrame).toBeNull();
    expect(hasDestroyListener(frame)).toBe(false);
    expect(hasDestroyListener(shown)).toBe(false);
});

test('a sprite that left the frame is not touched by its destruction', () => {
    const scene = createScene();
    const before = createFrame();
    const after = createFrame();
    const sprite = createSprite(scene);

    sprite.spriteFrame = before;
    sprite.spriteFrame = after;

    expect(hasDestroyListener(before)).toBe(false);

    before.destroy();

    expect(sprite.spriteFrame).toBe(after);
});

test('a frame that came with the node is listened to from its first activation', () => {
    const scene = createScene();
    const frame = createFrame();
    const template = new Node('template');
    (template.addComponent(Sprite) as Sprite).spriteFrame = frame;

    // instantiate writes '_spriteFrame' without the setter, as deserialization does.
    const copy = instantiate(template);
    const sprite = copy.getComponent(Sprite) as Sprite;
    copy.parent = scene;

    frame.destroy();

    expect(sprite.spriteFrame).toBeNull();
});

test('a frame destroyed before the first activation is dropped on it', () => {
    const scene = createScene();
    const frame = createFrame();
    const template = new Node('template');
    (template.addComponent(Sprite) as Sprite).spriteFrame = frame;
    const copy = instantiate(template);
    const sprite = copy.getComponent(Sprite) as Sprite;

    frame.destroy();
    copy.parent = scene;

    expect(sprite.spriteFrame).toBeNull();
});

test('a destroyed sprite stops listening, activated or not', () => {
    const scene = createScene();
    const frame = createFrame();
    const active = createSprite(scene, 'active');
    const neverActivated = createSprite(null, 'never-activated');

    active.spriteFrame = frame;
    neverActivated.spriteFrame = frame;

    active.node.destroy();
    neverActivated.node.destroy();
    CCObject._deferredDestroy();

    expect(hasDestroyListener(frame)).toBe(false);
    expect(() => frame.destroy()).not.toThrow();
});
