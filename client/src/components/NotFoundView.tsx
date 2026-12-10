import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Dial } from './Dial';
import { Icon } from './Icon';

interface Props {
  title?: string;
  text?: string;
  centre?: ReactNode;
}

export function NotFoundView({
  title = 'Рецепт не найден или удалён',
  text = 'Возможно, автор его убрал или ссылка устарела.',
  centre,
}: Props) {
  return (
    <div className="notfound">
      <Dial
        minutes={0}
        empty
        className="notfound__dial"
        centre={centre ?? <Icon name="search" size={56} className="notfound__icon" />}
      />
      <div className="notfound__text">
        <h1 className="notfound__title">{title}</h1>
        <p className="notfound__lede muted">{text}</p>
        <Link to="/" className="btn btn--ember btn--lg">
          В каталог
        </Link>
      </div>
    </div>
  );
}
