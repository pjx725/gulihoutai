/*
用来在内存中保存一些数据的工具模块
*/
// utils/memoryUtils.js
class MemoryUtils {
    constructor() {
        this._user = JSON.parse(localStorage.getItem('user') || '{}')
        this.listeners = []
    }

    get user() {
        return this._user
    }

    set user(value) {
        this._user = value
        // 保存到 localStorage
        if (value && value._id) {
            localStorage.setItem('user', JSON.stringify(value))
        } else {
            localStorage.removeItem('user')
        }
        // 通知所有监听器
        this.notifyListeners()
    }

    clearUser() {
        this.user = {}
    }

    // 添加监听器
    addListener(listener) {
        this.listeners.push(listener)
        return () => {
            this.listeners = this.listeners.filter(l => l !== listener)
        }
    }

    // 通知监听器
    notifyListeners() {
        this.listeners.forEach(listener => listener(this._user))
    }
}

const memoryUtils = new MemoryUtils()

// 为了向后兼容，导出实例
export default memoryUtils