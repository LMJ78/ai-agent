import { BookOpen, Heart, MessageCircle, Sparkles, Timer, X } from "lucide-react";

type Props = {
  name: string;
  onClose: () => void;
  onStartStudy: () => void;
  onStartLife: () => void;
};

export function Onboarding({ name, onClose, onStartStudy, onStartLife }: Props) {
  return (
    <div className="modal-backdrop onboarding-backdrop" role="dialog" aria-modal="true">
      <div className="onboarding-card">
        <button className="icon-btn onboarding-close" onClick={onClose} aria-label="关闭新手引导">
          <X size={17} />
        </button>
        <div className="onboarding-mark">
          <Sparkles size={22} />
        </div>
        <p className="onboarding-eyebrow">第一次见面</p>
        <h2>{name || "同学"}，先把「伴学」用起来</h2>
        <p className="onboarding-lead">
          不用先学一堆按钮。记住三件事，剩下的边用边熟悉。
        </p>

        <div className="onboarding-steps">
          <div className="onboarding-step">
            <span className="onboarding-step-icon"><BookOpen size={18} /></span>
            <div>
              <strong>学习模式：先看今天该做什么</strong>
              <p>学习首页会告诉你到期错题、今日专注和下一门课；点「开始专注」就是番茄钟。</p>
            </div>
          </div>
          <div className="onboarding-step">
            <span className="onboarding-step-icon"><MessageCircle size={18} /></span>
            <div>
              <strong>聊天：可以直接问，也可以让我一步一步讲</strong>
              <p>回答下面可以「加入错题本」；知识库打开课件后还能「问这一页」。</p>
            </div>
          </div>
          <div className="onboarding-step">
            <span className="onboarding-step-icon"><Heart size={18} /></span>
            <div>
              <strong>生活模式：日程、待办、习惯和新闻都在这里</strong>
              <p>左上角「学习 / 生活」随时切换；设置和退出在左下角账号菜单里。</p>
            </div>
          </div>
        </div>

        <div className="onboarding-actions">
          <button className="btn primary" onClick={onStartStudy}>
            <Timer size={15} /> 从学习首页开始
          </button>
          <button className="btn ghost" onClick={onStartLife}>
            先看看生活模式
          </button>
        </div>
        <button className="onboarding-skip" onClick={onClose}>先随便逛逛</button>
      </div>
    </div>
  );
}
