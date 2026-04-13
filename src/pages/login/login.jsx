import React from 'react';
import { LockOutlined, UserOutlined } from '@ant-design/icons';
import { Button, Form, Input } from 'antd';
import { Navigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux'

import './login.css';
import logo from '../../assets/images/logo.png';
import { login } from '../../redux/actions';

/* ====== 密码校验 ====== */
const pwdValidator = (_, value) => {
    const pwdReg = /^[a-zA-Z0-9_]+$/;
    if (!value) return Promise.reject(new Error('必须输入密码'));
    if (value.length < 4) return Promise.reject(new Error('密码必须大于 4 位'));
    if (value.length > 12) return Promise.reject(new Error('密码必须小于 12 位'));
    if (!pwdReg.test(value)) return Promise.reject(new Error('密码必须是英文、数字或下划线组成'));
    return Promise.resolve();
};

/* ====== 登录组件 ====== */
export default function Login() {
    const user = useSelector(state => state.user)
    const dispatch = useDispatch()
    const errorMsg = useSelector(state => state.user.errorMsg)

    //如果用户已经登录，自动跳转到管理界面
    if (user && user._id) {
        return <Navigate to='/' />
    }

    const onFinish = async (values) => {
        const { username, password } = values;
        dispatch(login(username, password));
    };

    return (
        <div className="login">
            <header className="login-header">
                <img src={logo} alt="logo" />
                <h1>React项目：后台管理平台</h1>
            </header>

            <section className="login-content">
                <div className={user.errorMsg ? 'error-msg show' : 'error-msg'}>{errorMsg}</div>
                <h2>用户登录</h2>
                <Form
                    name="login"
                    initialValues={{ remember: true }}
                    style={{ maxWidth: 360 }}
                    onFinish={onFinish}
                >
                    <Form.Item
                        name="username"
                        rules={[
                            { required: true, whitespace: true, message: '请输入用户名!' },
                            { min: 4, message: '用户名至少4位' },
                            { max: 12, message: '用户名最多12位' },
                            { pattern: /^[a-zA-Z0-9_]+$/, message: '用户名必须是英文、数字或下划线组成' }
                        ]}
                    >
                        <Input prefix={<UserOutlined style={{ color: 'rgba(0,0,0,.25)' }} />} placeholder="用户名" />
                    </Form.Item>

                    <Form.Item
                        name="password"
                        rules={[{ validator: pwdValidator }]}
                    >
                        <Input prefix={<LockOutlined style={{ color: 'rgba(0,0,0,.25)' }} />} type="password" placeholder="密码" />
                    </Form.Item>

                    <Form.Item>
                        <Button block type="primary" htmlType="submit">
                            登录
                        </Button>
                    </Form.Item>
                </Form>
            </section>
        </div>
    );
}