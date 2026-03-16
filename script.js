(function()
{
	'use strict';

	const STORAGE_KEY = 'planer_tasks';
	const DEFAULT_TAGS = [ 'работа', 'личное', 'срочно', 'дом', 'покупки', 'здоровье', 'финансы' ];
	// Праздники РФ (месяц-день, без года)
	const HOLIDAYS = [ '01-01', '01-02', '01-07', '02-23', '03-08', '05-01', '05-09', '06-12', '11-04' ];

	let tasks = [];
	let currentTagFilter = null;
	let currentView = 'calendar';
	let calendarDate = new Date();
	let selectedDay = '';
	let modalOpenDate = null;
	let editTaskId = null;
	let editSelectedTags = [];
	let addModalSelectedTags = [];

	function dateToStr( d )
	{
		return d.getFullYear() + '-' + String( d.getMonth() + 1 ).padStart( 2, '0' ) + '-' + String( d.getDate() ).padStart( 2, '0' );
	}

	function isWeekend( d )
	{
		const day = d.getDay();
		return day === 0 || day === 6;
	}

	function isHoliday( dateStr )
	{
		if ( !dateStr || dateStr.length < 10 )
			return false;
		const md = dateStr.slice( 5, 10 );
		return HOLIDAYS.indexOf( md ) !== -1;
	}

	const taskList = document.getElementById( 'taskList' );
	const statsEl = document.getElementById( 'stats' );
	const viewList = document.getElementById( 'viewList' );
	const viewCalendar = document.getElementById( 'viewCalendar' );
	const calendarGrid = document.getElementById( 'calendarGrid' );
	const calendarTitle = document.getElementById( 'calendarTitle' );
	const calendarPrev = document.getElementById( 'calendarPrev' );
	const calendarNext = document.getElementById( 'calendarNext' );
	const dayModal = document.getElementById( 'dayModal' );
	const modalOverlay = document.getElementById( 'modalOverlay' );
	const modalClose = document.getElementById( 'modalClose' );
	const modalDayTitle = document.getElementById( 'modalDayTitle' );
	const modalDayList = document.getElementById( 'modalDayList' );
	const modalEmpty = document.getElementById( 'modalEmpty' );
	const editModal = document.getElementById( 'editModal' );
	const editModalOverlay = document.getElementById( 'editModalOverlay' );
	const editModalClose = document.getElementById( 'editModalClose' );
	const editTaskForm = document.getElementById( 'editTaskForm' );
	const editTaskText = document.getElementById( 'editTaskText' );
	const editTaskDate = document.getElementById( 'editTaskDate' );
	const editTaskPriority = document.getElementById( 'editTaskPriority' );
	const editTaskDone = document.getElementById( 'editTaskDone' );
	const editTagChoicesEl = document.getElementById( 'editTagChoices' );
	const editNewTagInput = document.getElementById( 'editNewTag' );
	const editCancelBtn = document.getElementById( 'editCancelBtn' );
	const tagFiltersEl = document.getElementById( 'tagFilters' );
	const weekStripLabel = document.getElementById( 'weekStripLabel' );
	const weekDaysEl = document.getElementById( 'weekDays' );
	const dayTaskList = document.getElementById( 'dayTaskList' );
	const dayModalAddBtn = document.getElementById( 'dayModalAddBtn' );
	const listAddTaskBtn = document.getElementById( 'listAddTaskBtn' );
	const addTaskModal = document.getElementById( 'addTaskModal' );
	const addModalOverlay = document.getElementById( 'addModalOverlay' );
	const addModalClose = document.getElementById( 'addModalClose' );
	const addTaskForm = document.getElementById( 'addTaskForm' );
	const addTaskText = document.getElementById( 'addTaskText' );
	const addTaskDescription = document.getElementById( 'addTaskDescription' );
	const addTaskDate = document.getElementById( 'addTaskDate' );
	const addTaskPriority = document.getElementById( 'addTaskPriority' );
	const addTagChoicesEl = document.getElementById( 'addTagChoices' );
	const addNewTagInput = document.getElementById( 'addNewTag' );
	const addCancelBtn = document.getElementById( 'addCancelBtn' );
	const editTaskDescription = document.getElementById( 'editTaskDescription' );

	const TAG_COLORS = [ 'tag-color-0', 'tag-color-1', 'tag-color-2', 'tag-color-3', 'tag-color-4', 'tag-color-5', 'tag-color-6', 'tag-color-7' ];

	function loadFromStorage()
	{
		try
		{
			const raw = localStorage.getItem( STORAGE_KEY );
			if ( raw )
			{
				tasks = JSON.parse( raw );
				tasks.forEach( function( t )
				{
					if ( !Array.isArray( t.tags ) )
						t.tags = [];
					if ( t.description === undefined )
						t.description = '';
				} );
			}
			else
				tasks = [];
		}
		catch ( e )
		{
			tasks = [];
		}
	}

	function saveToStorage()
	{
		localStorage.setItem( STORAGE_KEY, JSON.stringify( tasks ) );
	}

	function generateId()
	{
		return Date.now().toString( 36 ) + Math.random().toString( 36 ).slice( 2 );
	}

	function parseTags( str )
	{
		if ( !str || !str.trim() )
			return [];
		return str.split( ',' ).map( function( s ) { return s.trim().toLowerCase(); } ).filter( Boolean );
	}

	function getAllTags()
	{
		const set = {};
		DEFAULT_TAGS.forEach( function( tag ) { set[ tag ] = true; } );
		tasks.forEach( function( t )
		{
			if ( t.tags )
				t.tags.forEach( function( tag ) { set[ tag ] = true; } );
		} );
		return Object.keys( set ).sort();
	}

	function getTagColorClass( tag )
	{
		const tags = getAllTags();
		const i = tags.indexOf( tag );
		return TAG_COLORS[ i >= 0 ? i % TAG_COLORS.length : 0 ];
	}

	function addTask( text, date, priority, tags, description )
	{
		if ( !text || !text.trim() )
			return;
		const tagList = Array.isArray( tags ) ? tags : ( tags ? parseTags( tags ) : [] );
		tasks.push(
			{
				id: generateId(),
				text: text.trim(),
				description: ( description && description.trim() ) ? description.trim() : '',
				date: date || '',
				priority: priority || 'medium',
				tags: tagList,
				done: false,
				createdAt: Date.now()
			}
		);
		saveToStorage();
		render();
	}

	function toggleDone( id )
	{
		const t = tasks.find( function( x ) { return x.id === id; } );
		if ( t )
		{
			t.done = !t.done;
			saveToStorage();
			render();
		}
	}

	function deleteTask( id )
	{
		tasks = tasks.filter( function( x ) { return x.id !== id; } );
		saveToStorage();
		render();
	}

	function updateTask( id, text, date, priority, tags, done, description )
	{
		const t = tasks.find( function( x ) { return x.id === id; } );
		if ( t )
		{
			if ( text !== undefined )
				t.text = text.trim();
			if ( date !== undefined )
				t.date = date;
			if ( priority !== undefined )
				t.priority = priority;
			if ( tags !== undefined )
				t.tags = Array.isArray( tags ) ? tags : parseTags( tags );
			if ( done !== undefined )
				t.done = !!done;
			if ( description !== undefined )
				t.description = ( description && description.trim() ) ? description.trim() : '';
			saveToStorage();
			render();
		}
	}

	function getFilteredTasks()
	{
		if ( !currentTagFilter )
			return tasks;
		return tasks.filter( function( x ) { return x.tags && x.tags.indexOf( currentTagFilter ) !== -1; } );
	}

	function formatDate( dateStr )
	{
		if ( !dateStr )
			return '';
		const d = new Date( dateStr + 'T00:00:00' );
		if ( isNaN( d.getTime() ) )
			return dateStr;
		const day = String( d.getDate() ).padStart( 2, '0' );
		const month = String( d.getMonth() + 1 ).padStart( 2, '0' );
		const year = d.getFullYear();
		return day + '.' + month + '.' + year;
	}

	function formatDateFull( dateStr )
	{
		if ( !dateStr )
			return '';
		const d = new Date( dateStr + 'T00:00:00' );
		if ( isNaN( d.getTime() ) )
			return dateStr;
		const months = [ 'января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря' ];
		return d.getDate() + ' ' + months[ d.getMonth() ] + ' ' + d.getFullYear();
	}

	function priorityLabel( p )
	{
		if ( p === 'high' )
			return 'Высокий';
		if ( p === 'low' )
			return 'Низкий';
		return 'Средний';
	}

	function createTaskElement( task )
	{
		const li = document.createElement( 'li' );
		li.className = 'task-item' + ( task.done ? ' done' : '' );
		li.dataset.id = task.id;

		const check = document.createElement( 'button' );
		check.type = 'button';
		check.className = 'task-check';
		check.setAttribute( 'aria-label', task.done ? 'Отметить невыполненным' : 'Отметить выполненным' );
		check.innerHTML = task.done ? '✓' : '';
		check.addEventListener( 'click', function() { toggleDone( task.id ); } );

		const body = document.createElement( 'div' );
		body.className = 'task-body';

		const textEl = document.createElement( 'div' );
		textEl.className = 'task-text';
		textEl.textContent = task.text;
		textEl.title = task.text;

		if ( task.description && task.description.trim() )
		{
			const descEl = document.createElement( 'div' );
			descEl.className = 'task-description';
			descEl.textContent = task.description;
			descEl.title = task.description;
			body.appendChild( textEl );
			body.appendChild( descEl );
		}
		else
			body.appendChild( textEl );

		const meta = document.createElement( 'div' );
		meta.className = 'task-meta';
		const dateSpan = document.createElement( 'span' );
		dateSpan.className = 'task-date';
		dateSpan.textContent = formatDate( task.date );
		const badge = document.createElement( 'span' );
		badge.className = 'priority-badge priority-' + task.priority;
		badge.textContent = priorityLabel( task.priority );
		meta.appendChild( dateSpan );
		meta.appendChild( badge );
		if ( task.tags && task.tags.length > 0 )
		{
			const tagsWrap = document.createElement( 'span' );
			tagsWrap.className = 'task-tags';
			task.tags.forEach( function( tag )
			{
				const span = document.createElement( 'span' );
				span.className = 'task-tag ' + getTagColorClass( tag );
				span.textContent = tag;
				tagsWrap.appendChild( span );
			} );
			meta.appendChild( tagsWrap );
		}
		body.appendChild( meta );

		const actions = document.createElement( 'div' );
		actions.className = 'task-actions';

		const btnEdit = document.createElement( 'button' );
		btnEdit.type = 'button';
		btnEdit.className = 'btn-icon';
		btnEdit.setAttribute( 'aria-label', 'Редактировать' );
		btnEdit.textContent = '✎';
		btnEdit.addEventListener( 'click', function()
		{
			openEditModal( task );
		} );

		const btnDel = document.createElement( 'button' );
		btnDel.type = 'button';
		btnDel.className = 'btn-icon btn-delete';
		btnDel.setAttribute( 'aria-label', 'Удалить' );
		btnDel.textContent = '×';
		btnDel.addEventListener( 'click', function() { deleteTask( task.id ); } );

		actions.appendChild( btnEdit );
		actions.appendChild( btnDel );

		li.appendChild( check );
		li.appendChild( body );
		li.appendChild( actions );
		return li;
	}

	function renderAddTagChoices()
	{
		if ( !addTagChoicesEl )
			return;
		const tags = getAllTags();
		addTagChoicesEl.innerHTML = '';
		tags.forEach( function( tag )
		{
			const btn = document.createElement( 'button' );
			btn.type = 'button';
			btn.className = 'tag-choice' + ( addModalSelectedTags.indexOf( tag ) !== -1 ? ' selected' : '' );
			btn.textContent = tag;
			btn.addEventListener( 'click', function()
			{
				const i = addModalSelectedTags.indexOf( tag );
				if ( i === -1 )
					addModalSelectedTags.push( tag );
				else
					addModalSelectedTags.splice( i, 1 );
				renderAddTagChoices();
			} );
			addTagChoicesEl.appendChild( btn );
		} );
	}

	function openAddTaskModal( defaultDate )
	{
		const today = dateToStr( new Date() );
		addTaskText.value = '';
		if ( addTaskDescription )
			addTaskDescription.value = '';
		addTaskDate.value = defaultDate || today;
		addTaskPriority.value = 'medium';
		addModalSelectedTags = [];
		renderAddTagChoices();
		if ( addNewTagInput )
			addNewTagInput.value = '';
		addTaskModal.classList.remove( 'hidden' );
		addTaskModal.setAttribute( 'aria-hidden', 'false' );
		addTaskText.focus();
	}

	function closeAddTaskModal()
	{
		addTaskModal.classList.add( 'hidden' );
		addTaskModal.setAttribute( 'aria-hidden', 'true' );
	}

	function submitAddTask()
	{
		const text = addTaskText.value.trim();
		if ( !text )
			return;
		addTask( text, addTaskDate.value || '', addTaskPriority.value, addModalSelectedTags.slice(), addTaskDescription ? addTaskDescription.value : '' );
		closeAddTaskModal();
	}

	function renderList()
	{
		if ( currentView !== 'list' )
			return;
		renderWeekStrip();
		renderDayTaskList();
	}

	function getWeekDates( dateStr )
	{
		const d = new Date( dateStr + 'T12:00:00' );
		const day = d.getDay();
		const diff = day === 0 ? -6 : 1 - day;
		const monday = new Date( d );
		monday.setDate( d.getDate() + diff );
		const out = [];
		for ( let i = 0; i < 7; i++ )
		{
			const x = new Date( monday );
			x.setDate( monday.getDate() + i );
			out.push( dateToStr( x ) );
		}
		return out;
	}

	function getWeekLabel( dateStr )
	{
		const d = new Date( dateStr + 'T12:00:00' );
		const months = [ 'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь' ];
		return months[ d.getMonth() ];
	}

	function getDayName( dateStr )
	{
		const d = new Date( dateStr + 'T12:00:00' );
		const names = [ 'Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб' ];
		return names[ d.getDay() ];
	}

	function renderWeekStrip()
	{
		const weekDates = getWeekDates( selectedDay );
		weekStripLabel.textContent = getWeekLabel( selectedDay );
		weekDaysEl.innerHTML = '';
		const todayStr = dateToStr( new Date() );
		weekDates.forEach( function( dateStr )
		{
			const d = new Date( dateStr + 'T12:00:00' );
			const dayNum = d.getDate();
			let dayClass = 'week-day' + ( dateStr === selectedDay ? ' selected' : '' ) + ( dateStr === todayStr ? ' today' : '' );
			if ( dateStr < todayStr )
				dayClass += ' past';
			if ( isWeekend( d ) || isHoliday( dateStr ) )
				dayClass += ' weekend-holiday';
			const div = document.createElement( 'div' );
			div.className = dayClass;
			div.dataset.date = dateStr;
			div.innerHTML = '<span class="week-day-name">' + getDayName( dateStr ) + '</span><span class="week-day-num">' + dayNum + '</span>';
			div.addEventListener( 'click', function()
			{
				selectedDay = dateStr;
				render();
			} );
			weekDaysEl.appendChild( div );
		} );
	}

	function createDayTaskBlock( task )
	{
		const colorClass = ( task.tags && task.tags[ 0 ] ) ? getTagColorClass( task.tags[ 0 ] ) : 'tag-color-0';
		const block = document.createElement( 'button' );
		block.type = 'button';
		block.className = 'day-task-block ' + colorClass + ( task.done ? ' done' : '' );

		const check = document.createElement( 'span' );
		check.className = 'day-task-block-check';
		check.innerHTML = task.done ? '✓' : '';
		check.addEventListener( 'click', function( e ) { e.stopPropagation(); toggleDone( task.id ); } );

		const textEl = document.createElement( 'span' );
		textEl.className = 'day-task-block-text';
		textEl.textContent = task.text;
		textEl.title = task.description && task.description.trim() ? task.text + '\n\n' + task.description : task.text;

		const actions = document.createElement( 'div' );
		actions.className = 'day-task-block-actions';
		const btnEdit = document.createElement( 'button' );
		btnEdit.type = 'button';
		btnEdit.className = 'btn-icon';
		btnEdit.setAttribute( 'aria-label', 'Редактировать' );
		btnEdit.textContent = '✎';
		btnEdit.addEventListener( 'click', function( e ) { e.stopPropagation(); openEditModal( task ); } );
		const btnDel = document.createElement( 'button' );
		btnDel.type = 'button';
		btnDel.className = 'btn-icon btn-delete';
		btnDel.setAttribute( 'aria-label', 'Удалить' );
		btnDel.textContent = '×';
		btnDel.addEventListener( 'click', function( e ) { e.stopPropagation(); deleteTask( task.id ); } );
		actions.appendChild( btnEdit );
		actions.appendChild( btnDel );

		block.appendChild( check );
		block.appendChild( textEl );
		block.appendChild( actions );
		return block;
	}

	function renderDayTaskList()
	{
		if ( !dayTaskList )
			return;
		let dayTasks = getTasksForDate( selectedDay );
		if ( currentTagFilter )
			dayTasks = dayTasks.filter( function( x ) { return x.tags && x.tags.indexOf( currentTagFilter ) !== -1; } );
		dayTaskList.innerHTML = '';
		dayTasks.forEach( function( task )
		{
			dayTaskList.appendChild( createDayTaskBlock( task ) );
		} );
	}

	function getTasksForDate( dateStr )
	{
		return tasks.filter( function( t ) { return t.date === dateStr; } );
	}

	function renderTagFilters()
	{
		if ( !tagFiltersEl )
			return;
		const tags = getAllTags();
		tagFiltersEl.innerHTML = '';
		tags.forEach( function( tag )
		{
			const btn = document.createElement( 'button' );
			btn.type = 'button';
			btn.className = 'tag-filter' + ( currentTagFilter === tag ? ' active' : '' );
			btn.textContent = tag;
			btn.addEventListener( 'click', function()
			{
				currentTagFilter = currentTagFilter === tag ? null : tag;
				render();
			} );
			tagFiltersEl.appendChild( btn );
		} );
	}

	function renderCalendar()
	{
		const year = calendarDate.getFullYear();
		const month = calendarDate.getMonth();
		const monthNames = [ 'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь' ];
		calendarTitle.textContent = monthNames[ month ] + ' ' + year;

		const first = new Date( year, month, 1 );
		let startDay = first.getDay() - 1;
		if ( startDay < 0 )
			startDay = 6;
		const daysInMonth = new Date( year, month + 1, 0 ).getDate();
		const todayStr = dateToStr( new Date() );

		calendarGrid.innerHTML = '';
		const totalCells = Math.ceil( ( startDay + daysInMonth ) / 7 ) * 7;
		let dayCount = 1 - startDay;

		for ( let i = 0; i < totalCells; i++ )
		{
			const cell = document.createElement( 'div' );
			cell.className = 'calendar-cell';
			const d = new Date( year, month, dayCount );
			const dateStr = dateToStr( d );
			const isOtherMonth = d.getMonth() !== month;
			if ( isOtherMonth )
				cell.classList.add( 'other-month' );
			if ( dateStr === todayStr )
				cell.classList.add( 'today' );
			if ( dateStr < todayStr )
				cell.classList.add( 'past' );
			if ( isWeekend( d ) )
				cell.classList.add( 'weekend' );
			if ( isHoliday( dateStr ) )
				cell.classList.add( 'holiday' );
			dayCount++;

			const dayNum = d.getDate();
			const dayEl = document.createElement( 'div' );
			dayEl.className = 'cell-day';
			dayEl.textContent = dayNum;
			cell.appendChild( dayEl );

			const dayTasks = getTasksForDate( dateStr );
			if ( dayTasks.length > 0 )
			{
				const wrap = document.createElement( 'div' );
				wrap.className = 'cell-tasks';
				dayTasks.slice( 0, 3 ).forEach( function( t )
				{
					const taskEl = document.createElement( 'div' );
					taskEl.className = 'cell-task cell-task-priority-' + ( t.priority || 'medium' ) + ( t.done ? ' done' : '' );
					taskEl.title = t.text + ( t.tags && t.tags[ 0 ] ? ' · ' + t.tags[ 0 ] : '' );
					const textSpan = document.createElement( 'span' );
					textSpan.className = 'cell-task-text';
					textSpan.textContent = t.text;
					taskEl.appendChild( textSpan );
					if ( t.tags && t.tags[ 0 ] )
					{
						const tagSpan = document.createElement( 'span' );
						tagSpan.className = 'cell-task-tag';
						tagSpan.textContent = t.tags[ 0 ];
						taskEl.appendChild( tagSpan );
					}
					wrap.appendChild( taskEl );
				} );
				if ( dayTasks.length > 3 )
				{
					const more = document.createElement( 'div' );
					more.className = 'cell-task cell-task-more';
					more.textContent = '+ ещё ' + ( dayTasks.length - 3 );
					wrap.appendChild( more );
				}
				cell.appendChild( wrap );
			}

			cell.addEventListener( 'click', function()
			{
				openDayModal( dateStr );
			} );
			calendarGrid.appendChild( cell );
		}
	}

	function openDayModal( dateStr )
	{
		modalOpenDate = dateStr;
		modalDayTitle.textContent = formatDateFull( dateStr );
		const dayTasks = getTasksForDate( dateStr );
		modalDayList.innerHTML = '';
		dayTasks.forEach( function( task )
		{
			modalDayList.appendChild( createTaskElement( task ) );
		} );
		modalEmpty.classList.toggle( 'hidden', dayTasks.length > 0 );
		dayModal.classList.remove( 'hidden' );
		dayModal.setAttribute( 'aria-hidden', 'false' );
	}

	function closeDayModal()
	{
		dayModal.classList.add( 'hidden' );
		dayModal.setAttribute( 'aria-hidden', 'true' );
		modalOpenDate = null;
	}

	function renderEditTagChoices()
	{
		if ( !editTagChoicesEl )
			return;
		const tags = getAllTags();
		editTagChoicesEl.innerHTML = '';
		tags.forEach( function( tag )
		{
			const btn = document.createElement( 'button' );
			btn.type = 'button';
			btn.className = 'tag-choice' + ( editSelectedTags.indexOf( tag ) !== -1 ? ' selected' : '' );
			btn.textContent = tag;
			btn.addEventListener( 'click', function()
			{
				const i = editSelectedTags.indexOf( tag );
				if ( i === -1 )
					editSelectedTags.push( tag );
				else
					editSelectedTags.splice( i, 1 );
				renderEditTagChoices();
			} );
			editTagChoicesEl.appendChild( btn );
		} );
	}

	function openEditModal( task )
	{
		editTaskId = task.id;
		editTaskText.value = task.text;
		if ( editTaskDescription )
			editTaskDescription.value = task.description || '';
		editTaskDate.value = task.date || '';
		editTaskPriority.value = task.priority || 'medium';
		editTaskDone.checked = !!task.done;
		editSelectedTags = ( task.tags && task.tags.slice() ) || [];
		renderEditTagChoices();
		if ( editNewTagInput )
			editNewTagInput.value = '';
		editModal.classList.remove( 'hidden' );
		editModal.setAttribute( 'aria-hidden', 'false' );
		editTaskText.focus();
	}

	function closeEditModal()
	{
		editModal.classList.add( 'hidden' );
		editModal.setAttribute( 'aria-hidden', 'true' );
		editTaskId = null;
	}

	function saveEditTask()
	{
		if ( !editTaskId )
			return;
		const text = editTaskText.value.trim();
		if ( !text )
			return;
		updateTask( editTaskId, text, editTaskDate.value || '', editTaskPriority.value, editSelectedTags.slice(), editTaskDone.checked, editTaskDescription ? editTaskDescription.value : '' );
		closeEditModal();
	}

	function setView( view )
	{
		currentView = view;
		document.querySelectorAll( '.view-tab' ).forEach( function( btn )
		{
			btn.classList.toggle( 'active', btn.dataset.view === view );
		} );
		viewList.classList.toggle( 'hidden', view !== 'list' );
		viewCalendar.classList.toggle( 'hidden', view !== 'calendar' );
		if ( view === 'list' )
			renderList();
		else if ( view === 'calendar' )
			renderCalendar();
	}

	function render()
	{
		if ( currentView === 'list' )
		{
			renderList();
		}
		else if ( taskList )
		{
			const filtered = getFilteredTasks();
			taskList.innerHTML = '';
			filtered.forEach( function( task )
			{
				taskList.appendChild( createTaskElement( task ) );
			} );
		}
		renderTagFilters();

		const active = tasks.filter( function( x ) { return !x.done; } ).length;
		const done = tasks.length - active;
		statsEl.textContent = 'Активных: ' + active + ' · Выполнено: ' + done;

		if ( currentView === 'calendar' )
			renderCalendar();
		if ( modalOpenDate && dayModal && !dayModal.classList.contains( 'hidden' ) )
		{
			const dayTasks = getTasksForDate( modalOpenDate );
			modalDayList.innerHTML = '';
			dayTasks.forEach( function( task )
			{
				modalDayList.appendChild( createTaskElement( task ) );
			} );
			modalEmpty.classList.toggle( 'hidden', dayTasks.length > 0 );
		}
	}

	function init()
	{
		const today = new Date();
		selectedDay = dateToStr( today );

		loadFromStorage();
		render();

		if ( dayModalAddBtn )
			dayModalAddBtn.addEventListener( 'click', function()
			{
				openAddTaskModal( modalOpenDate );
			} );

		if ( listAddTaskBtn )
			listAddTaskBtn.addEventListener( 'click', function()
			{
				openAddTaskModal( selectedDay );
			} );

		if ( addTaskForm )
			addTaskForm.addEventListener( 'submit', function( e ) { e.preventDefault(); submitAddTask(); } );
		if ( addCancelBtn )
			addCancelBtn.addEventListener( 'click', closeAddTaskModal );
		if ( addModalOverlay )
			addModalOverlay.addEventListener( 'click', closeAddTaskModal );
		if ( addModalClose )
			addModalClose.addEventListener( 'click', closeAddTaskModal );
		if ( addNewTagInput )
			addNewTagInput.addEventListener( 'keydown', function( e )
			{
				if ( e.key === 'Enter' )
				{
					const tag = addNewTagInput.value.trim().toLowerCase();
					if ( tag && addModalSelectedTags.indexOf( tag ) === -1 )
					{
						addModalSelectedTags.push( tag );
						renderAddTagChoices();
						addNewTagInput.value = '';
					}
					e.preventDefault();
				}
			} );

		if ( modalOverlay )
			modalOverlay.addEventListener( 'click', closeDayModal );
		if ( modalClose )
			modalClose.addEventListener( 'click', closeDayModal );
		document.addEventListener( 'keydown', function( e )
		{
			if ( e.key !== 'Escape' )
				return;
			if ( addTaskModal && !addTaskModal.classList.contains( 'hidden' ) )
				closeAddTaskModal();
			else if ( editModal && !editModal.classList.contains( 'hidden' ) )
				closeEditModal();
			else if ( dayModal && !dayModal.classList.contains( 'hidden' ) )
				closeDayModal();
		} );

		if ( editTaskForm )
			editTaskForm.addEventListener( 'submit', function( e ) { e.preventDefault(); saveEditTask(); } );
		if ( editCancelBtn )
			editCancelBtn.addEventListener( 'click', closeEditModal );
		if ( editModalOverlay )
			editModalOverlay.addEventListener( 'click', closeEditModal );
		if ( editModalClose )
			editModalClose.addEventListener( 'click', closeEditModal );
		if ( editNewTagInput )
			editNewTagInput.addEventListener( 'keydown', function( e )
			{
				if ( e.key === 'Enter' )
				{
					const tag = editNewTagInput.value.trim().toLowerCase();
					if ( tag && editSelectedTags.indexOf( tag ) === -1 )
					{
						editSelectedTags.push( tag );
						renderEditTagChoices();
						editNewTagInput.value = '';
					}
					e.preventDefault();
				}
			} );

		document.querySelectorAll( '.view-tab' ).forEach( function( btn )
		{
			btn.addEventListener( 'click', function()
			{
				setView( btn.dataset.view );
			} );
		} );

		calendarPrev.addEventListener( 'click', function()
		{
			calendarDate.setMonth( calendarDate.getMonth() - 1 );
			renderCalendar();
		} );

		calendarNext.addEventListener( 'click', function()
		{
			calendarDate.setMonth( calendarDate.getMonth() + 1 );
			renderCalendar();
		} );
	}

	init();
})();
