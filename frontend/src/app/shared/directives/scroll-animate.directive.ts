import { Directive, ElementRef, OnInit, OnDestroy, Renderer2 } from '@angular/core';

@Directive({
  selector: '[appScrollAnimate]',
  standalone: true
})
export class ScrollAnimateDirective implements OnInit, OnDestroy {
  private observer!: IntersectionObserver;

  constructor(
    private el: ElementRef,
    private renderer: Renderer2
  ) {}

  ngOnInit(): void {
    // Check if IntersectionObserver is supported (SSR/Prerendering fallback check)
    if (typeof window !== 'undefined' && 'IntersectionObserver' in window) {
      this.observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              this.renderer.addClass(this.el.nativeElement, 'animated');
              // Unobserve immediately after triggering to keep transition one-shot
              this.observer.unobserve(this.el.nativeElement);
            }
          });
        },
        {
          threshold: 0.15, // Trigger when 15% of the component enters viewport
          rootMargin: '0px 0px -50px 0px' // Offset to trigger slightly before/as it crosses the bottom fold
        }
      );

      this.observer.observe(this.el.nativeElement);
    } else {
      // Fallback: immediately add animated class if observer is unsupported
      this.renderer.addClass(this.el.nativeElement, 'animated');
    }
  }

  ngOnDestroy(): void {
    if (this.observer) {
      this.observer.disconnect();
    }
  }
}
