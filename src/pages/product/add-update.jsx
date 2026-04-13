import React, { useCallback, useEffect, useState, useRef } from 'react'
import { Card, Form, Input, Cascader, Button, message } from 'antd'
import { LeftOutlined } from '@ant-design/icons';
import { useNavigate, useLocation } from 'react-router-dom';

import { reqCategorys, reqAddProduct, reqUpdateProduct } from '../../api'
import PicturesWall from './pictures-wall';
import RichTextEditor from './rich-text-editor';
/*
添加/修改商品页
*/
const { Item } = Form
const { TextArea } = Input;

const priceValidator = (_, value) => {
    if (!value) return Promise.resolve();

    const priceRegex = /^\d+(\.\d{1,2})?$/;

    if (!priceRegex.test(value)) {
        return Promise.reject(new Error('价格必须是数字，最多两位小数'));
    }

    if (Number(value) <= 0) {
        return Promise.reject(new Error('价格必须大于0'));
    }

    return Promise.resolve();
};

const fixImageUrls = (images) => {
    if (!images || !Array.isArray(images)) return [];

    return images.map(img => {
        return `http://localhost:5000/upload/${img}`;
    }).filter(url => url !== '');
};

export default function ProductAddUpdate() {
    const navigate = useNavigate();
    const location = useLocation();

    // 直接从 location.state 获取商品数据
    const product = location.state;

    // 状态初始化
    const [options, setOptions] = useState([]);
    const [loading, setLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [isUpdate, setIsUpdate] = useState(!!product);
    const [productImages, setProductImages] = useState([]);
    const [form] = Form.useForm();
    const [initialized, setInitialized] = useState(false);
    const initializedRef = useRef(false);
    const picturesWallRef = useRef();
    // 添加富文本编辑器 ref
    const richTextEditorRef = useRef();

    // 监听 location.state 的变化，更新 isUpdate 状态
    useEffect(() => {
        const currentProduct = location.state;
        setIsUpdate(!!currentProduct);

        // 重置初始化状态
        setInitialized(false);
        initializedRef.current = false;
        setOptions([]);
        form.resetFields();

        // 如果商品有图片数据，修正URL后保存
        if (currentProduct && currentProduct.imgs) {
            const fixedImages = fixImageUrls(currentProduct.imgs);
            setProductImages(fixedImages);
        } else {
            setProductImages([]);
        }

        // 清空图片
        if (picturesWallRef.current) {
            picturesWallRef.current.clearAll();
        }

        // 清空富文本编辑器内容（如果是新增模式）
        if (richTextEditorRef.current && !currentProduct) {
            richTextEditorRef.current.clearContent();
        }
    }, [location.state, form]);

    // 初始化分类选项
    const initOptions = (categorys) => {
        const newOptions = categorys.map(c => ({
            value: c._id,
            label: c.name,
            isLeaf: false,
        }));
        setOptions(newOptions);
    };

    // 获取一级分类列表
    const getCategorys = useCallback(async () => {
        try {
            setLoading(true);
            const categorys = await reqCategorys('0');
            if (categorys) {
                initOptions(categorys);
                return categorys;
            }
            return [];
        } catch (error) {
            message.error('加载分类失败: ' + error.message);
            return [];
        } finally {
            setLoading(false);
        }
    }, []);

    // 加载二级分类数据
    const loadSubCategory = useCallback(async (parentId) => {
        try {
            const childCategorys = await reqCategorys(parentId);
            if (childCategorys) {
                return childCategorys;
            }
            return [];
        } catch (error) {
            console.error('加载二级分类失败:', error);
            return [];
        }
    }, []);

    const initData = useCallback(async () => {
        if (initializedRef.current) return;
        try {
            // 1. 加载一级分类
            await getCategorys();

            // 2. 如果是更新模式且有商品数据，处理商品数据
            if (isUpdate && product) {
                let ids = [];
                if (product.pCategoryId === '0') {
                    // 商品是一级分类的商品
                    ids = [product.categoryId];
                } else if (product.pCategoryId && product.categoryId) {
                    // 商品是二级分类的商品
                    ids = [product.pCategoryId, product.categoryId];
                }

                // 3. 如果是二级分类，加载二级分类数据并更新options
                if (product.pCategoryId && product.pCategoryId !== '0') {
                    const secondLevelCategories = await loadSubCategory(product.pCategoryId);

                    setOptions(prevOptions => {
                        const newOptions = [...prevOptions];
                        const parentOption = newOptions.find(opt => opt.value === product.pCategoryId);

                        if (parentOption && secondLevelCategories.length > 0) {
                            parentOption.children = secondLevelCategories.map(category => ({
                                value: category._id,
                                label: category.name,
                                isLeaf: true,
                            }));
                        }
                        return newOptions;
                    });
                }

                // 4. 设置表单初始值
                form.setFieldsValue({
                    name: product.name || '',
                    desc: product.desc || '',
                    price: product.price || '',
                    category: ids,
                });

                // 5. 如果有商品详情，设置到富文本编辑器中
                if (product.detail && richTextEditorRef.current) {
                    richTextEditorRef.current.setContent(product.detail);
                }
            }

            // 标记为已初始化
            initializedRef.current = true;
            setInitialized(true);

        } catch (error) {
            message.error('初始化数据失败');
        }
    }, [isUpdate, product, getCategorys, loadSubCategory, form]);

    // 初始化数据
    useEffect(() => {
        initData();
    }, [initData]);

    // 用于加载下一级列表的回调函数
    const loadData = async (selectedOptions) => {
        const targetOption = selectedOptions[selectedOptions.length - 1];
        targetOption.loading = true;
        try {
            const childCategorys = await reqCategorys(targetOption.value);

            if (childCategorys) {
                targetOption.children = childCategorys.map(category => ({
                    value: category._id,
                    label: category.name,
                    isLeaf: true,
                }));

                const newOptions = [...options];
                setOptions(newOptions);
            }
        } catch (error) {
            console.error('加载子分类失败:', error);
        } finally {
            targetOption.loading = false;
            const newOptions = [...options];
            setOptions(newOptions);
        }
    };

    const formItemLayout = {
        labelCol: { span: 2 },
        wrapperCol: { span: 8 },
    };

    const title = (
        <span>
            <LeftOutlined
                style={{ color: '#1DA57A', marginRight: 10, fontSize: 20 }}
                onClick={() => navigate(-1)} />
            <span>{isUpdate ? '修改商品' : '添加商品'}</span>
        </span>
    );

    const handleSubmit = async (values) => {
        // 验证富文本编辑器内容
        if (richTextEditorRef.current) {
            const detailContent = richTextEditorRef.current.getDetail();

            // 检查富文本内容是否为空（去除HTML标签后）
            const textContent = detailContent.replace(/<[^>]*>/g, '').trim();
            if (textContent.length === 0) {
                message.warning('请填写商品详情');
                return;
            }

            // 检查内容长度是否合理
            if (textContent.length < 10) {
                message.warning('商品详情至少需要10个字符');
                return;
            }
        } else {
            message.error('无法获取商品详情编辑器，请刷新重试');
            return;
        }

        // 通过ref获取图片数据
        if (picturesWallRef.current) {
            const imgs = picturesWallRef.current.getImgs();
            const fileList = picturesWallRef.current.getFileList();

            // 检查是否有上传的图片
            const uploadingFiles = fileList.filter(file => file.status === 'uploading');
            if (uploadingFiles.length > 0) {
                message.warning('请等待图片上传完成后再提交');
                return;
            }

            // 构建完整的表单数据
            const formData = {
                name: values.name,
                desc: values.desc,
                price: values.price,
                detail: richTextEditorRef.current.getDetail(), // 获取富文本内容
                imgs: imgs, // 添加图片数据（文件名数组）
                // 根据category数组获取分类信息
                pCategoryId: '',
                categoryId: values.category[values.category.length - 1], // 最后一级是分类ID
            };

            // 如果是二级分类，还需要父分类ID
            if (values.category.length > 1) {
                formData.pCategoryId = values.category[0]; // 第一级是父分类ID
            } else {
                formData.pCategoryId = '0'; // 一级分类
            }

            try {
                setSubmitting(true);

                let result;
                if (isUpdate && product) {
                    // 更新商品
                    formData._id = product._id; // 添加商品ID
                    result = await reqUpdateProduct(formData);

                    if (result.status === 0) {
                        message.success('更新商品成功');
                        navigate('/product');
                    } else {
                        message.error(result.msg || '更新商品失败');
                    }
                } else {
                    // 添加商品
                    result = await reqAddProduct(formData);

                    if (result.status === 0) {
                        message.success('添加商品成功');
                        navigate('/product');
                    } else {
                        message.error(result.msg || '添加商品失败');
                    }
                }
            } catch (error) {
                console.error('提交失败:', error);
                message.error('操作失败，请重试');
            } finally {
                setSubmitting(false);
            }
        } else {
            message.error('无法获取图片数据，请刷新重试');
        }
    };

    return (
        <Card title={title}>
            <Form
                form={form}
                {...formItemLayout}
                onFinish={handleSubmit}
            >
                <Item
                    label="商品名称"
                    name="name"
                    rules={[{ required: true, message: '必须输入商品名称!' }]}
                >
                    <Input placeholder='请输入商品名称' />
                </Item>
                <Item
                    label="商品描述"
                    name="desc"
                    rules={[{ required: true, message: '必须输入商品描述!' }]}>
                    <TextArea rows={2} placeholder='请输入商品描述' />
                </Item>
                <Item
                    label="商品价格"
                    name='price'
                    rules={[
                        { required: true, message: '必须输入商品价格!' },
                        { validator: priceValidator }
                    ]}
                >
                    <Input
                        type='number'
                        placeholder='请输入商品价格'
                        suffix="RMB"
                        step="0.01"
                        min="0.01"
                    />
                </Item>
                <Item
                    label="商品分类"
                    name="category"
                    rules={[{ required: true, message: '请选择商品分类!' }]}
                >
                    <Cascader
                        options={options}
                        loadData={loadData}
                        placeholder={loading ? "加载分类中..." : "请选择商品分类"}
                        notFoundContent={options.length === 0 ? "暂无分类数据" : undefined}
                        changeOnSelect={true}
                        displayRender={(labels) => labels.join(' / ')}
                        loading={loading}
                    />
                </Item>
                <Item label="商品图片">
                    {/* 传递修正后的图片数据 */}
                    <PicturesWall ref={picturesWallRef} productImages={productImages} />
                </Item>
                <Item label="商品详情" labelCol={{ span: 2 }} wrapperCol={{ span: 20 }}>
                    {/* 使用 ref 引用富文本编辑器，并传递初始内容 */}
                    <RichTextEditor
                        ref={richTextEditorRef}
                        initialContent={product?.detail || ''}
                    />
                </Item>
                <Item wrapperCol={{ offset: 2, span: 8 }}>
                    <Button
                        type='primary'
                        htmlType="submit"
                        loading={loading || !initialized || submitting}
                        disabled={submitting}
                    >
                        {isUpdate ? '更新商品' : '添加商品'}
                    </Button>
                </Item>
            </Form>
        </Card>
    );
}