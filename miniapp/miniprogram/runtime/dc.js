// 设计稿逻辑运行所需的最小 React 外壳：DCLogic（带批量更新的 setState）和 createElement。
// 语义对齐 React 18：同一轮事件里的多次 setState 合并到一次渲染，函数式更新拿到最新的待提交状态，
// 回调在提交后执行；渲染前 this.state 仍是旧值（设计稿逻辑依赖这一点）。

const VNODE = '$$vnode';
const Fragment = 'frag';

function flatten(list, out) {
  for (const c of list) {
    if (c == null || c === false || c === true) continue;
    if (Array.isArray(c)) flatten(c, out);
    else out.push(c);
  }
  return out;
}

function createElement(type, props, ...children) {
  const p = Object.assign({}, props || {});
  const key = p.key; delete p.key;
  const ref = p.ref; delete p.ref;
  if (p.children != null && !children.length) children = [p.children];
  delete p.children;
  if (type && type.prototype && type.prototype.vtype) {
    // 类组件：只支持 runtime/shims.js 里声明了 vtype 的替身（相机、声波）
    const inst = { props: p };
    if (ref && typeof ref === 'object') ref.current = inst;
    return { [VNODE]: true, t: type.prototype.vtype, p, k: key, c: [] };
  }
  return { [VNODE]: true, t: type, p, k: key, c: flatten(children, []) };
}

class Component {
  constructor(props) { this.props = props || {}; }
  setState() {}
}

const React = { createElement, Component, Fragment, createRef: () => ({ current: null }) };

class DCLogic {
  constructor(props) {
    this.props = props || {};
    this.state = {};
    this._q = [];
    this._cbs = [];
    this._pending = false;
    this._render = null;
    this._mounted = false;
  }

  setState(update, cb) {
    this._q.push(update);
    if (cb) this._cbs.push(cb);
    if (!this._pending) {
      this._pending = true;
      Promise.resolve().then(() => this._flush());
    }
  }

  _flush() {
    this._pending = false;
    const q = this._q;
    this._q = [];
    let s = this.state, changed = false;
    for (const u of q) {
      const patch = typeof u === 'function' ? u.call(this, s, this.props) : u;
      if (patch != null) { s = Object.assign({}, s, patch); changed = true; }
    }
    this.state = s;
    const cbs = this._cbs;
    this._cbs = [];
    if (changed && this._mounted) {
      if (this._render) this._render();
      if (this.componentDidUpdate) this.componentDidUpdate();
    }
    cbs.forEach(cb => { try { cb(); } catch (e) { console.error(e); } });
  }

  // 由页面调用：首帧渲染 + componentDidMount
  mount(render) {
    this._render = render;
    this._mounted = true;
    render();
    if (this.componentDidMount) this.componentDidMount();
  }

  unmount() {
    this._mounted = false;
    if (this.componentWillUnmount) this.componentWillUnmount();
  }
}

module.exports = { React, DCLogic, VNODE, Fragment };
