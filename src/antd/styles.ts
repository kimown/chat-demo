import { createStyles } from 'antd-style'

/**
 * antd 版界面的布局样式（对齐参考 UI）：
 * 左侧 280px 会话栏 + 主区域；主区域为「顶栏 + 居中消息列 + 吸底输入区」。
 */
export const useStyle = createStyles(({ token, css }) => {
  const monoFont =
    "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace"
  return {
    layout: css`
      display: flex;
      width: 100%;
      height: var(--app-viewport-height, 100vh);
      margin-top: var(--app-viewport-top, 0px);
      overflow: hidden;
      background: ${token.colorBgContainer};
    `,
    side: css`
      display: flex;
      flex-direction: column;
      flex: none;
      box-sizing: border-box;
      width: 280px;
      height: 100%;
      padding: 0 12px;
      background: ${token.colorBgLayout};
      border-inline-end: 1px solid ${token.colorBorderSecondary};
    `,
    logo: css`
      display: flex;
      flex: none;
      align-items: center;
      gap: 8px;
      box-sizing: border-box;
      padding: 0 24px;
      margin: 24px 0 12px;

      span {
        font-size: 16px;
        font-weight: 600;
        color: ${token.colorText};
      }
    `,
    newChat: css`
      flex: none;
      margin: 0 4px 4px;
    `,
    conversations: css`
      flex: 1;
      min-height: 0;
      margin-top: 12px;
      padding: 0;
      overflow-y: auto;
      scrollbar-width: thin;

      .ant-conversations-list {
        padding-inline-start: 0;
      }

      .ant-conversations-item {
        padding: 0 8px;
      }
    `,
    sideFooter: css`
      display: flex;
      flex: none;
      align-items: center;
      justify-content: flex-start;
      gap: 4px;
      height: 48px;
      padding: 0 4px;
      border-top: 1px solid ${token.colorBorderSecondary};
    `,
    main: css`
      display: flex;
      flex-direction: column;
      flex: 1;
      min-width: 0;
      min-height: 0;
    `,
    header: css`
      display: flex;
      flex: none;
      align-items: center;
      gap: 12px;
      box-sizing: border-box;
      height: 60px;
      padding: 0 20px;
      border-bottom: 1px solid ${token.colorBorderSecondary};

      strong {
        overflow: hidden;
        font-size: 15px;
        font-weight: 600;
        color: ${token.colorText};
        white-space: nowrap;
        text-overflow: ellipsis;
      }

      .ant-btn {
        flex: none;
      }

      @media (max-width: 767px) {
        height: 52px;
        padding: 0 8px;
        gap: 4px;
      }
    `,
    saveError: css`
      flex: none;
      margin: 12px 20px 0;
    `,
    center: css`
      display: flex;
      flex: 1;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-height: 0;
      gap: 16px;
      padding: 0 24px;
      overflow-y: auto;
    `,
    home: css`
      display: flex;
      flex-direction: column;
      box-sizing: border-box;
      width: 100%;
      max-width: 790px;
      margin: auto;
      padding: 24px 20px 64px;
    `,
    greeting: css`
      margin-bottom: 24px;
      font-size: 28px;
      line-height: 38px;
      font-weight: 600;
      text-align: center;
      color: ${token.colorText};

      @media (max-width: 767px) {
        font-size: 22px;
        line-height: 30px;
      }
    `,
    messages: css`
      flex: 1;
      min-height: 0;
      padding: 16px max(20px, calc((100% - 840px) / 2));
      overflow-y: auto;

      .ant-bubble {
        max-width: 100%;
      }

      .ant-bubble-content {
        width: 100%;
        min-width: 0;
        max-width: 100%;
      }

      @media (max-width: 767px) {
        padding: 12px 16px;
      }
    `,
    assistantContent: css`
      width: 100%;
      min-width: 0;
      padding-top: 4px;
      font-size: 15px;
      line-height: 1.7;
      color: ${token.colorText};
    `,
    userContent: css`
      max-width: min(100%, 640px);
      padding: 10px 16px;
      margin-inline-start: auto;
      font-size: 15px;
      line-height: 24px;
      color: ${token.colorText};
      white-space: pre-wrap;
      word-break: break-word;
      background: ${token.colorFillTertiary};
      border-radius: 18px;
    `,
    messageActions: css`
      display: flex;
      gap: 2px;
      margin-top: 4px;
      opacity: 0.45;
      transition: opacity 0.2s ${token.motionEaseInOut};

      &:hover,
      &:focus-within {
        opacity: 1;
      }
    `,
    footer: css`
      position: sticky;
      bottom: 0;
      z-index: 10;
      flex: none;
      box-sizing: border-box;
      width: min(100%, 840px);
      margin: 0 auto;
      padding: 8px 20px 12px;
      background: linear-gradient(
        to bottom,
        transparent 0,
        ${token.colorBgContainer} 24px,
        ${token.colorBgContainer} 100%
      );

      @media (max-width: 767px) {
        padding: 8px 16px calc(6px + env(safe-area-inset-bottom));
      }
    `,
    caveat: css`
      display: block;
      padding-top: 8px;
      font-size: 11px;
      line-height: 16px;
      text-align: center;
      color: ${token.colorTextTertiary};
      user-select: none;
    `,
    toolText: css`
      font-size: 12px;
      color: ${token.colorTextSecondary};
      user-select: none;
    `,
    keyboard: css`
      padding: 0 4px;
      font-family: ${monoFont};
      font-size: 11px;
      color: ${token.colorTextTertiary};
      user-select: none;

      @media (max-width: 767px) {
        display: none;
      }
    `,
  }
})
