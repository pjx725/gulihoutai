import React, { useState, forwardRef, useImperativeHandle, useEffect } from 'react';
import { PlusOutlined } from '@ant-design/icons';
import { Image, Upload, message, Modal } from 'antd';

import { reqDeleteImg } from '../../api';

const getBase64 = file =>
    new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result);
        reader.onerror = error => reject(error);
    });

const PicturesWall = forwardRef((props, ref) => {
    const [previewOpen, setPreviewOpen] = useState(false);
    const [previewImage, setPreviewImage] = useState('');
    const [fileList, setFileList] = useState([]);
    const [toBeDeleted, setToBeDeleted] = useState([]); // 新增：存储待删除的图片

    // 监听外部传入的初始数据
    useEffect(() => {
        if (props.productImages && props.productImages.length > 0) {
            const formattedList = props.productImages.map((img, index) => {
                let name, url;

                // 处理传入的图片数据
                if (img) {
                    url = img;
                    name = img.split('/').pop() || `图片${index + 1}`;
                }

                return {
                    uid: `-initial-${index}-${Date.now()}`,
                    name: name,  // 保存文件名，用于删除
                    status: 'done',
                    url: url,
                    isNew: false, // 标记是否为新增图片
                };
            });
            setFileList(formattedList);
        } else {
            setFileList([]);
        }
        setToBeDeleted([]); // 重置待删除列表
    }, [props.productImages]);

    // 暴露方法给父组件
    useImperativeHandle(ref, () => ({
        // 获取所有已上传图片文件名的数组
        getImgs: () => {
            const doneFiles = fileList.filter(file => file.status === 'done');
            // 返回文件名数组
            return doneFiles.map(file => {
                return file.name;
            });
        },
        // 获取所有图片数据
        getFileList: () => {
            return fileList;
        },
        // 获取待删除的图片列表
        getToBeDeleted: () => {
            return toBeDeleted;
        },
        // 执行实际删除操作（由父组件在提交时调用）
        confirmDelete: async () => {
            const deletePromises = toBeDeleted.map(fileName =>
                reqDeleteImg(fileName).catch(error => {
                    console.error(`删除图片 ${fileName} 失败:`, error);
                    return { status: 1, msg: `删除图片 ${fileName} 失败` };
                })
            );

            const results = await Promise.allSettled(deletePromises);

            // 检查所有删除操作的结果
            const failedDeletes = results.filter(
                (result, index) => result.status === 'rejected' ||
                    (result.status === 'fulfilled' && result.value.status !== 0)
            );

            if (failedDeletes.length > 0) {
                return {
                    success: false,
                    message: `有 ${failedDeletes.length} 张图片删除失败`
                };
            }

            // 清空待删除列表
            setToBeDeleted([]);
            return {
                success: true,
                message: '所有图片删除成功'
            };
        },
        // 设置图片数据（用于编辑时初始化）
        setFileList: (list) => {
            if (list.length > 0) {
                const formattedList = list.map((file, index) => {
                    let url = file.url || file;
                    let name = file.name;

                    if (!name && url) {
                        // 如果是完整 URL，提取文件名
                        if (typeof url === 'string' && (url.startsWith('http://') || url.startsWith('https://'))) {
                            name = url.split('/').pop() || `图片${index + 1}`;
                        } else {
                            name = `图片${index + 1}`;
                        }
                    }

                    if (url && typeof url === 'string' && !url.startsWith('http://') && !url.startsWith('https://') && !url.startsWith('data:')) {
                        url = `http://localhost:5000/upload/${url}`;
                    }

                    return {
                        uid: file.uid || `-ref-${index}-${Date.now()}`,
                        name: name || `图片${index + 1}`,
                        status: 'done',
                        url: url,
                        isNew: false,
                        ...file
                    };
                });
                setFileList(formattedList);
            } else {
                setFileList([]);
            }
            setToBeDeleted([]);
        },
        // 清空所有图片
        clearAll: () => {
            // 将所有已有的服务器图片添加到待删除列表
            const existingServerImages = fileList.filter(
                file => file.status === 'done' && file.name && !file.isNew
            );

            if (existingServerImages.length > 0) {
                setToBeDeleted(prev => [
                    ...prev,
                    ...existingServerImages.map(file => file.name)
                ]);
            }

            setFileList([]);
        }
    }), [fileList, toBeDeleted]);

    const handlePreview = async file => {
        if (!file.url && !file.preview) {
            file.preview = await getBase64(file.originFileObj);
        }
        setPreviewImage(file.url || file.preview);
        setPreviewOpen(true);
    };

    const handleRemove = async (file) => {
        return new Promise((resolve) => {
            Modal.confirm({
                title: '确认删除',
                content: `确定要删除该图片吗？`,
                onOk: async () => {
                    try {
                        // 如果是已经上传到服务器的图片，添加到待删除列表
                        if (file.status === 'done' && file.name && !file.isNew) {
                            setToBeDeleted(prev => [...prev, file.name]);
                        }
                        // 如果是新上传但还未保存的图片，直接从前端移除
                        else if (file.isNew) {
                            message.success('新图片已删除');
                        }
                        resolve(true); // 允许从列表中删除
                    } catch (error) {
                        message.error('删除图片失败！');
                        resolve(false); // 阻止删除
                    }
                },
                onCancel: () => {
                    resolve(false); // 阻止删除
                }
            });
        });
    };

    const handleChange = ({ file, fileList: newFileList }) => {
        // 一旦上传成功，将当前上传的file的信息修正
        if (file.status === 'done') {
            const result = file.response;

            if (result && result.status === 0) {
                message.success('上传图片成功！');
                const { name, url } = result.data;
                // 更新文件列表中的对应文件
                const updatedFileList = newFileList.map(f => {
                    if (f.uid === file.uid) {
                        return {
                            ...f,
                            name: name, // 使用服务器返回的文件名
                            url: url, // 使用完整URL
                            isNew: true, // 标记为新上传的图片
                        };
                    }
                    return f;
                });
                setFileList(updatedFileList);
                return;
            } else {
                message.error('上传图片失败！');
            }
        } else if (file.status === 'error') {
            message.error(`${file.name} 上传失败！`);
        }

        // 对于其他状态（上传中、删除等），直接更新
        setFileList(newFileList);
    };

    const uploadButton = (
        <button style={{ border: 0, background: 'none' }} type="button">
            <PlusOutlined />
            <div style={{ marginTop: 8 }}>上传图片</div>
        </button>
    );

    return (
        <div>
            <Upload
                action="/manage/img/upload"
                accept='image/*'
                name='image'
                listType="picture-card"
                fileList={fileList}
                onPreview={handlePreview}
                onChange={handleChange}
                onRemove={handleRemove}
                beforeUpload={(file) => {
                    const isImage = file.type.startsWith('image/');
                    if (!isImage) {
                        message.error('只能上传图片文件');
                        return Upload.LIST_IGNORE;
                    }
                    return true;
                }}
            >
                {fileList.length >= 8 ? null : uploadButton}
            </Upload>
            {previewImage && (
                <Image
                    style={{ display: 'none' }}
                    preview={{
                        open: previewOpen,
                        onOpenChange: visible => setPreviewOpen(visible),
                        afterOpenChange: visible => !visible && setPreviewImage(''),
                    }}
                    src={previewImage}
                />
            )}
        </div>
    );
});

PicturesWall.defaultProps = {
    productImages: [],
};

PicturesWall.displayName = 'PicturesWall';

export default PicturesWall;