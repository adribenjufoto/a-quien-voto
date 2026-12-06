import type { BoardElement, ElementType } from '../../model/types'

export interface CardProps<T extends ElementType = ElementType> {
  el: BoardElement<T>
  editing: boolean
  selected: boolean
  inColumn: boolean
}
