// src/components/header/index.jsx
import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom'
import { ExclamationCircleFilled } from '@ant-design/icons';
import { Modal } from 'antd';

import LinkButton from '../link-button'
import { reqWeather } from '../../api';
import menuList from '../../config/menuConfig'
import memoryUtils from '../../utils/memoryUtils';
import storageUtils from '../../utils/storageUtils'
import './index.css';

/* ========== Header 组件 ========== */
export default function Header() {
    const navigate = useNavigate()
    const formatTime = (t) =>
        `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')} ${String(
            t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}:${String(t.getSeconds()).padStart(2, '0')}`;

    const [weather, setWeather] = useState(null);
    const [time, setTime] = useState(formatTime(new Date()));

    useEffect(() => {
        reqWeather().then(weatherData => {
            setWeather(weatherData);
        });
        const timer = setInterval(() => setTime(formatTime(new Date())), 1000);
        return () => clearInterval(timer);
    }, []);

    // 实时天气描述
    const weatherDesc = weather?.weather ?? '—';

    const location = useLocation()
    const getTitle = () => {
        //得到当前请求路径
        const path = location.pathname
        let title
        menuList.forEach(item => {
            if (item.key === path) {
                title = item.title
            } else if (item.children) {
                const cItem = item.children.find(cItem => path.indexOf(cItem.key) === 0)
                if (cItem) {
                    title = cItem.title
                }
            }
        })
        return title
    }
    const title = getTitle()

    const { confirm } = Modal;
    const showConfirm = () => {
        confirm({
            icon: <ExclamationCircleFilled />,
            content: '确定退出吗？',
            onOk: () => {
                //删除保存的user数据
                storageUtils.removeUser()
                memoryUtils.user = {}
                //跳转到login
                navigate('/login', { replace: true })
            }
        });
    };

    return (
        <div className="header">
            <div className="header-top">
                <span>欢迎，admin</span>
                <LinkButton onClick={showConfirm}>退出</LinkButton>
            </div>
            <div className="header-bottom">
                <div className="header-bottom-left">{title}</div>
                <div className="header-bottom-right">
                    <span>{time}</span>
                    <span>{weatherDesc}</span>
                </div>
            </div>
        </div>
    );
}