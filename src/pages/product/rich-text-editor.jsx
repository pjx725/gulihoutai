import React, { useState, forwardRef, useImperativeHandle } from 'react'
import { EditorState, convertToRaw, ContentState } from 'draft-js';
import { Editor } from 'react-draft-wysiwyg';
import draftToHtml from 'draftjs-to-html';
import htmlToDraft from 'html-to-draftjs';
import 'react-draft-wysiwyg/dist/react-draft-wysiwyg.css';

const RichTextEditor = forwardRef((props, ref) => {
    const [editorState, setEditorState] = useState(() => {
        // 如果有初始内容，则初始化编辑器状态
        if (props.initialContent) {
            const contentBlock = htmlToDraft(props.initialContent);
            if (contentBlock) {
                const contentState = ContentState.createFromBlockArray(contentBlock.contentBlocks);
                return EditorState.createWithContent(contentState);
            }
        }
        return EditorState.createEmpty();
    });

    /*
    输入过程中实时的回调
    */
    const onEditorStateChange = (editorState) => {
        setEditorState(editorState)
        props.onChange && props.onChange(
            draftToHtml(convertToRaw(editorState.getCurrentContent()))
        );
    };

    const uploadImageCallBack = (file) => {
        return new Promise((resolve, reject) => {
            const xhr = new XMLHttpRequest()
            xhr.open('POST', '/manage/img/upload')
            const data = new FormData()
            data.append('image', file)
            xhr.send(data)
            xhr.addEventListener('load', () => {
                const response = JSON.parse(xhr.responseText)
                resolve({ data: { link: response.data.url } })
            })
            xhr.addEventListener('error', () => {
                reject(new Error('图片上传失败'))
            })
        })
    }

    useImperativeHandle(ref, () => ({
        // 获取富文本内容（HTML格式）
        getDetail: () => draftToHtml(convertToRaw(editorState.getCurrentContent())),
        // 清空编辑器内容
        clearContent: () => setEditorState(EditorState.createEmpty()),
        // 设置编辑器内容
        setContent: (htmlContent) => {
            if (htmlContent) {
                const contentBlock = htmlToDraft(htmlContent);
                if (contentBlock) {
                    const contentState = ContentState.createFromBlockArray(contentBlock.contentBlocks);
                    setEditorState(EditorState.createWithContent(contentState));
                }
            } else {
                setEditorState(EditorState.createEmpty());
            }
        }
    }));

    return (
        <div>
            <Editor
                editorState={editorState}
                editorStyle={{ border: '1px solid black', minHeight: 200, paddingLeft: 10 }}
                onEditorStateChange={onEditorStateChange}
                toolbar={{
                    options: ['inline', 'list', 'textAlign', 'link', 'image'],
                    image: {
                        uploadCallback: uploadImageCallBack,
                        previewImage: true,
                        inputAccept: 'image/jpeg,image/jpg,image/png,image/gif,image/webp'
                    },
                }}
            />
        </div>
    );
})

RichTextEditor.displayName = 'RichTextEditor';

export default RichTextEditor;