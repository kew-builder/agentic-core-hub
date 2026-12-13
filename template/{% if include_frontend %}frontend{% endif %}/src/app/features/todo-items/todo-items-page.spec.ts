import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideFakeAuth } from '../../../testing/fake-auth';
import { errorInterceptor } from '../../core/errors/error.interceptor';
import { NotificationService } from '../../core/notifications/notification.service';
import { TodoItemDto } from '../../core/api/generated/models/todo-item-dto';
import { TodoItemsPage } from './todo-items-page';

const listUrl = '/api/v1/todo-items?Page=1&PageSize=20';

function item(overrides: Partial<TodoItemDto> = {}): TodoItemDto {
  return {
    id: 'id-1',
    title: 'Buy milk',
    isDone: false,
    createdAt: '2026-01-01T00:00:00Z',
    completedAt: null,
    ...overrides,
  };
}

/** Success body: `{ success: true, message, data }`. */
function ok<T>(data: T) {
  return { success: true, message: 'Success', data };
}

/** Error body: `{ success: false, message, code?, errors?, traceId? }`. */
function fail(message: string, extra: object = {}) {
  return { success: false, message, ...extra };
}

function page(items: TodoItemDto[]) {
  return ok({ items, page: 1, pageSize: 20, totalCount: items.length });
}

/** Real component + real HttpClient + real interceptors; only the network is fake. */
describe('TodoItemsPage', () => {
  let fixture: ComponentFixture<TodoItemsPage>;
  let backend: HttpTestingController;
  let el: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [TodoItemsPage],
      providers: [
        provideFakeAuth(),
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    backend = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(TodoItemsPage);
    el = fixture.nativeElement as HTMLElement;
    await settle();
  });

  afterEach(() => backend.verify());

  /**
   * Lets promises, signals and change detection settle. (Not whenStable(): it waits for
   * pending HTTP requests, which these tests answer by hand.)
   */
  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      await new Promise((resolve) => setTimeout(resolve));
      TestBed.tick();
    }
  }

  async function respond(req: TestRequest, body: object | null, status = 200): Promise<void> {
    req.flush(body, { status, statusText: status === 200 ? 'OK' : 'Error' });
    await settle();
  }

  async function typeTitleAndSubmit(title: string): Promise<void> {
    const input = el.querySelector<HTMLInputElement>('#title')!;
    input.value = title;
    input.dispatchEvent(new Event('input'));
    el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    await settle();
  }

  it('shows loading, then the items', async () => {
    expect(el.textContent).toContain('Loading');

    await respond(
      backend.expectOne(listUrl),
      page([item(), item({ id: 'id-2', title: 'Walk dog', isDone: true })]),
    );

    const rows = [...el.querySelectorAll('li')].map(
      (li) => li.querySelector('.title')!.textContent,
    );
    expect(rows).toEqual(['Buy milk', 'Walk dog']);
    expect(el.querySelector('li.done')!.textContent).toContain('Walk dog');
  });

  it('shows an empty state', async () => {
    await respond(backend.expectOne(listUrl), page([]));

    expect(el.textContent).toContain('Nothing to do yet.');
  });

  it('when loading fails, shows an error with retry instead of spinning forever', async () => {
    await respond(backend.expectOne(listUrl), fail('Boom', { traceId: 't-1' }), 500);

    expect(el.textContent).toContain('Could not load your items.');
    expect(el.textContent).not.toContain('Loading');

    el.querySelector<HTMLButtonElement>('.load-error button')!.click();
    await settle();
    await respond(backend.expectOne(listUrl), page([item()]));
    expect(el.textContent).toContain('Buy milk');
  });

  it('adds an item and reloads the list', async () => {
    await respond(backend.expectOne(listUrl), page([]));

    await typeTitleAndSubmit('Buy milk');
    const create = backend.expectOne({ method: 'POST', url: '/api/v1/todo-items' });
    expect(create.request.body).toEqual({ title: 'Buy milk' });
    await respond(create, ok(item()), 201);
    await respond(backend.expectOne(listUrl), page([item()]));

    expect(el.textContent).toContain('Buy milk');
    expect(el.querySelector<HTMLInputElement>('#title')!.value).toBe('');
  });

  it('does not call the API when the title is empty and says why', async () => {
    await respond(backend.expectOne(listUrl), page([]));

    await typeTitleAndSubmit('');
    el.querySelector<HTMLInputElement>('#title')!.dispatchEvent(new Event('blur'));
    await settle();

    backend.expectNone({ method: 'POST' });
    expect(el.querySelector('#title-error')!.textContent).toContain('Title is required.');
  });

  it('shows server validation errors under the field', async () => {
    await respond(backend.expectOne(listUrl), page([]));

    await typeTitleAndSubmit('   ');
    await respond(
      backend.expectOne({ method: 'POST', url: '/api/v1/todo-items' }),
      fail('One or more validation errors occurred.', {
        code: 'Validation',
        errors: { Title: ["'Title' must not be empty."] },
      }),
      400,
    );

    expect(el.querySelector('#title-error')!.textContent).toContain("'Title' must not be empty.");
    expect(el.querySelector('#title')!.getAttribute('aria-invalid')).toBe('true');
    expect(el.querySelector<HTMLButtonElement>('button[type=submit]')!.disabled).toBe(false);
  });

  it('shows other 4xx errors on the form', async () => {
    await respond(backend.expectOne(listUrl), page([]));

    await typeTitleAndSubmit('Buy milk');
    await respond(
      backend.expectOne({ method: 'POST', url: '/api/v1/todo-items' }),
      fail('Owner is required.', { errors: { OwnerId: ['Owner is required.'] } }),
      400,
    );

    expect(el.querySelector('.form-error')!.textContent).toContain('Owner is required.');
  });

  it('re-enables the form after a server error so the user can retry', async () => {
    await respond(backend.expectOne(listUrl), page([]));

    await typeTitleAndSubmit('Buy milk');
    await respond(backend.expectOne({ method: 'POST', url: '/api/v1/todo-items' }), null, 503);

    expect(el.querySelector<HTMLButtonElement>('button[type=submit]')!.disabled).toBe(false);
    expect(el.querySelector('.form-error')).toBeNull();
  });

  it('completes an item', async () => {
    await respond(backend.expectOne(listUrl), page([item()]));

    el.querySelector<HTMLButtonElement>('li button')!.click();
    await settle();
    await respond(
      backend.expectOne({ method: 'POST', url: '/api/v1/todo-items/id-1/complete' }),
      ok(item({ isDone: true })),
    );
    await respond(backend.expectOne(listUrl), page([item({ isDone: true })]));

    expect(el.querySelector('li.done')).not.toBeNull();
  });

  it('on 409 explains the conflict and reloads the stale list', async () => {
    await respond(backend.expectOne(listUrl), page([item()]));

    el.querySelector<HTMLButtonElement>('li button')!.click();
    await settle();
    await respond(
      backend.expectOne({ method: 'POST', url: '/api/v1/todo-items/id-1/complete' }),
      fail('Todo item is already completed.', { code: 'TodoItem.AlreadyCompleted' }),
      409,
    );
    await respond(backend.expectOne(listUrl), page([item({ isDone: true })]));

    expect(TestBed.inject(NotificationService).toasts()).toMatchObject([
      { kind: 'info', message: 'Todo item is already completed.' },
    ]);
  });

  it('deletes an item', async () => {
    await respond(backend.expectOne(listUrl), page([item()]));

    [...el.querySelectorAll<HTMLButtonElement>('li button')]
      .find((b) => b.textContent === 'Delete')!
      .click();
    await settle();
    await respond(backend.expectOne({ method: 'DELETE', url: '/api/v1/todo-items/id-1' }), {
      success: true,
      message: 'Deleted',
    });
    await respond(backend.expectOne(listUrl), page([]));

    expect(el.textContent).toContain('Nothing to do yet.');
  });
});
