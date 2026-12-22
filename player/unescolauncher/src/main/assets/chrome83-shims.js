// Compatibility for the Android 11 projector's built-in WebView.
if (!AbortSignal.timeout) {
    AbortSignal.timeout = function (milliseconds) {
        const controller = new AbortController();
        setTimeout(() => controller.abort(), milliseconds);
        return controller.signal;
    };
}
if (typeof OffscreenCanvas === 'undefined') {
    globalThis.OffscreenCanvas = function (width, height) {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        return canvas;
    };
}
if (!Object.hasOwn) Object.hasOwn = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
if (!Array.prototype.at) {
    Object.defineProperty(Array.prototype, 'at', {
        configurable: true,
        writable: true,
        value(index) {
            const offset = Math.trunc(index) || 0;
            return this[offset < 0 ? this.length + offset : offset];
        }
    });
}
if (typeof FinalizationRegistry === 'undefined') {
    // GeoTIFF registers its optional workers for best-effort collection.
    globalThis.FinalizationRegistry = class {
        register() {}
        unregister() { return false; }
    };
}
if (typeof Animation !== 'undefined' && !('finished' in Animation.prototype)) {
    Object.defineProperty(Animation.prototype, 'finished', {
        get() {
            if (this.playState === 'finished') return Promise.resolve(this);
            return new Promise((resolve, reject) => {
                this.addEventListener('finish', () => resolve(this), { once: true });
                this.addEventListener('cancel', () => reject(new DOMException('Animation cancelled', 'AbortError')), { once: true });
            });
        }
    });
}
if (!AbortSignal.any) AbortSignal.any = signals => {
    const c = new AbortController();
    const stop = () => {
        for (const signal of signals) signal.removeEventListener('abort',stop);
        c.abort();
    };
    for (const signal of signals) {
        if (signal.aborted) {stop();break;}
        signal.addEventListener('abort',stop,{once:true});
    }
    return c.signal;
};
if (!String.prototype.replaceAll) Object.defineProperty(String.prototype,'replaceAll',{
    configurable:true,writable:true,
    value(pattern,replacement){
        if (pattern instanceof RegExp) return this.replace(pattern,replacement);
        return this.replace(new RegExp(String(pattern).replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'g'),replacement);
    }
});
for (const prototype of [Element.prototype, Document.prototype, DocumentFragment.prototype]) {
    if (!prototype.replaceChildren) Object.defineProperty(prototype,'replaceChildren',{
        configurable:true,writable:true,
        value(...children) {
            const nodes=document.createDocumentFragment();
            nodes.append(...children);
            while (this.firstChild) this.removeChild(this.firstChild);
            this.appendChild(nodes);
        }
    });
}
if (!Array.prototype.findLastIndex) {
    Object.defineProperty(Array.prototype, 'findLastIndex', {
        configurable: true, writable: true,
        value(predicate, thisArg) {
            if (typeof predicate !== 'function') throw new TypeError('Expected a function');
            for (let i = this.length - 1; i >= 0; i--) {
                if (predicate.call(thisArg, this[i], i, this)) return i;
            }
            return -1;
        }
    });
}
