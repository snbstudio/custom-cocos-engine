import type { screenAdapter as ScreenAdapterInstance } from 'pal/screen-adapter';

function resizeWindow (width: number, height: number): void {
    Object.defineProperty(window, 'innerWidth', { value: width, configurable: true, writable: true });
    Object.defineProperty(window, 'innerHeight', { value: height, configurable: true, writable: true });
    window.dispatchEvent(new Event('resize'));
}

describe('web screen adapter: zero-sized window', () => {
    let screenAdapter: typeof ScreenAdapterInstance;
    const onWindowResize = jest.fn();
    const onFullscreenChange = jest.fn();

    beforeAll(() => {
        // The adapter looks its elements up when the module is evaluated, and does not create them in the test environment.
        document.body.innerHTML = '<div id="GameDiv"><div id="Cocos3dGameContainer"><canvas id="GameCanvas"></canvas></div></div>';
        jest.resetModules();
        screenAdapter = require('pal/screen-adapter').screenAdapter;
        screenAdapter.init({ configOrientation: 'auto', exactFitScreen: true, isHeadlessMode: false }, () => {});
        screenAdapter.on('window-resize', onWindowResize);
        screenAdapter.on('fullscreen-change', onFullscreenChange);
    });

    beforeEach(() => {
        resizeWindow(1024, 768);
        onWindowResize.mockClear();
        onFullscreenChange.mockClear();
    });

    afterAll(() => {
        screenAdapter.off('window-resize', onWindowResize);
        screenAdapter.off('fullscreen-change', onFullscreenChange);
    });

    test('a normal resize is dispatched', () => {
        resizeWindow(800, 600);
        expect(onWindowResize.mock.calls).toEqual([[800, 600]]);
    });

    test.each([[0, 0], [0, 768], [1024, 0]])('%d x %d is not dispatched', (width, height) => {
        resizeWindow(width, height);
        expect(onWindowResize).not.toHaveBeenCalled();
    });

    test('restoring the window to the same size is dispatched once', () => {
        resizeWindow(0, 0);
        resizeWindow(1024, 768);
        expect(onWindowResize.mock.calls).toEqual([[1024, 768]]);
    });

    test('restoring the window to another size is dispatched once', () => {
        resizeWindow(0, 0);
        resizeWindow(640, 480);
        expect(onWindowResize.mock.calls).toEqual([[640, 480]]);
    });

    test('fullscreen-change follows the same rule', () => {
        // @ts-expect-error private field
        const eventName = screenAdapter._fn.fullscreenchange as string;
        document.dispatchEvent(new Event(eventName));
        expect(onFullscreenChange.mock.calls).toEqual([[1024, 768]]);

        onFullscreenChange.mockClear();
        resizeWindow(0, 0);
        document.dispatchEvent(new Event(eventName));
        expect(onFullscreenChange).not.toHaveBeenCalled();
    });
});
